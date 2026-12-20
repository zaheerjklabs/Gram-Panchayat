from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    User,
    Book,
    BookStatus,
    BookTransaction,
    TransactionStatus,
    Notification,
    NotificationType,
)
from app.security import require_member
from app.services.library_service import (
    get_or_create_settings,
    sync_overdue_and_reminders,
    serialize_register_row,
    next_tx_code,
)

router = APIRouter(prefix="/api/member", tags=["Member Dashboard"])


@router.get("/dashboard")
def member_dashboard(user: User = Depends(require_member), db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    member = user.member_profile
    if not member:
        raise HTTPException(status_code=404, detail="Member profile not found")

    settings = get_or_create_settings(db)
    today = date.today()

    all_txs = (
        db.query(BookTransaction)
        .options(joinedload(BookTransaction.book))
        .filter(BookTransaction.member_id == member.id)
        .order_by(BookTransaction.issue_date.desc(), BookTransaction.id.desc())
        .all()
    )

    active = []
    history = []
    overdue_count = 0
    for tx in all_txs:
        row = serialize_register_row(tx)
        row["days_remaining"] = (tx.due_date - today).days if tx.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE) else None
        row["renewals_count"] = tx.renewals_count
        if tx.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE):
            active.append(row)
            if row["is_overdue"]:
                overdue_count += 1
        history.append(row)

    notifs = (
        db.query(Notification)
        .filter(Notification.member_id == member.id)
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )

    return {
        "member": {
            "id": member.id,
            "member_code": member.member_code,
            "full_name": member.full_name,
            "mobile": member.mobile,
            "village_name": member.village_name,
            "address": member.address,
            "email": member.email,
            "status": member.status,
            "joined_at": member.joined_at,
        },
        "rules": {
            "max_books_per_member": settings.max_books_per_member,
            "default_borrow_days": settings.default_borrow_days,
            "active_count": len(active),
            "overdue_count": overdue_count,
            "total_borrowed_ever": len(all_txs),
        },
        "active_borrows": active,
        "history": history,
        "notifications": [
            {
                "id": n.id,
                "type": n.type.value if hasattr(n.type, "value") else str(n.type),
                "title": n.title,
                "message": n.message,
                "is_read": n.is_read,
                "created_at": n.created_at,
            }
            for n in notifs
        ],
    }


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, user: User = Depends(require_member), db: Session = Depends(get_db)):
    member = user.member_profile
    notif = (
        db.query(Notification)
        .filter(Notification.id == notif_id, Notification.member_id == member.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(user: User = Depends(require_member), db: Session = Depends(get_db)):
    member = user.member_profile
    db.query(Notification).filter(Notification.member_id == member.id, Notification.is_read == False).update(
        {"is_read": True}
    )
    db.commit()
    return {"ok": True}


@router.post("/books/{book_code}/borrow")
def member_borrow_book(book_code: str, user: User = Depends(require_member), db: Session = Depends(get_db)):
    """Self-service borrow when a logged-in member scans a book's QR code."""
    sync_overdue_and_reminders(db)
    member = user.member_profile
    if not member or member.status != "ACTIVE":
        raise HTTPException(status_code=403, detail="Your library membership is not active.")

    book = db.query(Book).filter(Book.book_code.ilike(book_code.strip())).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found.")
    if book.status != BookStatus.AVAILABLE:
        raise HTTPException(status_code=400, detail=f"This book is currently {book.status.value} and cannot be borrowed.")

    settings = get_or_create_settings(db)
    active_count = (
        db.query(BookTransaction)
        .filter(
            BookTransaction.member_id == member.id,
            BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
        )
        .count()
    )
    if active_count >= settings.max_books_per_member:
        raise HTTPException(
            status_code=400,
            detail=f"You already have {active_count} borrowed book(s) (maximum allowed: {settings.max_books_per_member}). Please return a book first.",
        )

    today = date.today()
    due_date = today + timedelta(days=settings.default_borrow_days)
    tx = BookTransaction(
        tx_code=next_tx_code(db),
        book_id=book.id,
        member_id=member.id,
        issue_date=today,
        due_date=due_date,
        status=TransactionStatus.ISSUED,
        notes="Borrowed via QR code self-scan",
    )
    book.status = BookStatus.BORROWED
    db.add(tx)
    db.flush()

    db.add(
        Notification(
            user_id=member.user_id,
            member_id=member.id,
            type=NotificationType.ISSUED,
            title=f"Book Borrowed: {book.title}",
            message=f"You borrowed '{book.title}' ({book.book_code}) on {today.isoformat()} via QR scan. Please return it by {due_date.isoformat()}.",
        )
    )
    db.commit()
    db.refresh(tx)
    return {
        "message": f"You borrowed '{book.title}'! Please return it by {due_date.isoformat()}.",
        "transaction": serialize_register_row(tx),
    }


@router.post("/books/{book_code}/return")
def member_return_book(book_code: str, user: User = Depends(require_member), db: Session = Depends(get_db)):
    """Self-service return when the borrowing member scans their book's QR code."""
    member = user.member_profile
    if not member:
        raise HTTPException(status_code=404, detail="Member profile not found.")

    book = db.query(Book).filter(Book.book_code.ilike(book_code.strip())).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found.")

    tx = (
        db.query(BookTransaction)
        .filter(
            BookTransaction.book_id == book.id,
            BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
        )
        .first()
    )
    if not tx:
        raise HTTPException(status_code=400, detail="This book is not currently borrowed.")
    if tx.member_id != member.id:
        raise HTTPException(
            status_code=403,
            detail="Only the member who borrowed this book (or a Panchayat Librarian) can return it.",
        )

    today = date.today()
    tx.actual_return_date = today
    tx.status = TransactionStatus.RETURNED
    tx.notes = ((tx.notes or "") + "\nReturned via QR code self-scan").strip()
    book.status = BookStatus.AVAILABLE

    db.add(
        Notification(
            user_id=member.user_id,
            member_id=member.id,
            type=NotificationType.RETURNED,
            title=f"Book Returned: {book.title}",
            message=f"Thank you! '{book.title}' ({book.book_code}) was returned on {today.isoformat()} via QR scan.",
        )
    )
    db.commit()
    db.refresh(tx)
    return {
        "message": f"Thank you! '{book.title}' has been returned and is now Available.",
        "transaction": serialize_register_row(tx),
    }
