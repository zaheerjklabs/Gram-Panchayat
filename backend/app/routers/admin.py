import os
import uuid
from collections import defaultdict
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from fastapi.responses import Response
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func

from app.config import get_settings
from app.database import get_db
from app.models import (
    User,
    UserRole,
    LibraryMember,
    Book,
    BookStatus,
    BookCategory,
    BookTransaction,
    TransactionStatus,
    Notification,
    NotificationType,
    AuditLog,
)
from app.schemas import (
    BookCreate,
    BookUpdate,
    CategoryCreate,
    CategoryUpdate,
    AdminMemberCreate,
    AdminMemberUpdate,
    IssueBookRequest,
    ReturnBookRequest,
    RenewBookRequest,
    SettingsUpdate,
)
from app.security import require_admin, hash_password
from app.services.qr_service import generate_book_qr
from app.services.library_service import (
    get_or_create_settings,
    log_audit,
    sync_overdue_and_reminders,
    next_book_code,
    next_member_code,
    next_tx_code,
    serialize_book_public,
    serialize_register_row,
)
from app.services.report_service import build_csv_bytes, build_pdf_report

router = APIRouter(prefix="/api/admin", tags=["Admin Dashboard"])
app_settings = get_settings()


def extract_book_code(identifier: str) -> str:
    raw = identifier.strip()
    if "/book/" in raw:
        return raw.split("/book/")[-1].split("?")[0].split("#")[0].strip().rstrip("/")
    if "|" in raw:
        return raw.split("|")[-1].strip()
    return raw


def _resolve_book(db: Session, identifier: str) -> Optional[Book]:
    code = extract_book_code(identifier)
    book = (
        db.query(Book)
        .options(
            joinedload(Book.category),
            joinedload(Book.qr_record),
            joinedload(Book.transactions).joinedload(BookTransaction.member),
        )
        .filter(
            or_(
                Book.book_code.ilike(code),
                Book.isbn == code,
            )
        )
        .first()
    )
    if not book and code.isdigit():
        book = (
            db.query(Book)
            .options(
                joinedload(Book.category),
                joinedload(Book.qr_record),
                joinedload(Book.transactions).joinedload(BookTransaction.member),
            )
            .filter(Book.id == int(code))
            .first()
        )
    return book


def _resolve_member(db: Session, identifier: str) -> Optional[LibraryMember]:
    raw = identifier.strip()
    code = raw.split("|")[-1].strip() if "|" in raw else raw
    return (
        db.query(LibraryMember)
        .filter(
            or_(
                LibraryMember.member_code.ilike(code),
                LibraryMember.mobile == code,
            )
        )
        .first()
    )


# ==================== OVERVIEW & ANALYTICS ====================
@router.get("/overview")
def admin_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    today = date.today()
    settings = get_or_create_settings(db)

    total_books = db.query(Book).count()
    available_books = db.query(Book).filter(Book.status == BookStatus.AVAILABLE).count()
    borrowed_books = db.query(Book).filter(Book.status == BookStatus.BORROWED).count()
    lost_books = db.query(Book).filter(Book.status == BookStatus.LOST).count()
    damaged_books = db.query(Book).filter(Book.status == BookStatus.DAMAGED).count()
    overdue_books = (
        db.query(BookTransaction)
        .filter(
            BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
            BookTransaction.due_date < today,
        )
        .count()
    )
    total_members = db.query(LibraryMember).count()
    active_members = db.query(LibraryMember).filter(LibraryMember.status == "ACTIVE").count()

    # Monthly circulation (last 6 months)
    months: list[tuple[int, int, str]] = []
    cur_y, cur_m = today.year, today.month
    for _ in range(6):
        months.append((cur_y, cur_m, date(cur_y, cur_m, 1).strftime("%b %Y")))
        cur_m -= 1
        if cur_m == 0:
            cur_m = 12
            cur_y -= 1
    months.reverse()

    issued_map = defaultdict(int)
    returned_map = defaultdict(int)
    all_txs = db.query(BookTransaction).all()
    for tx in all_txs:
        if tx.issue_date:
            issued_map[(tx.issue_date.year, tx.issue_date.month)] += 1
        if tx.actual_return_date:
            returned_map[(tx.actual_return_date.year, tx.actual_return_date.month)] += 1

    monthly_circulation = [
        {
            "month": label,
            "issued": issued_map[(y, m)],
            "returned": returned_map[(y, m)],
        }
        for (y, m, label) in months
    ]

    # Category-wise book distribution
    cats = db.query(BookCategory).all()
    cat_counts = dict(db.query(Book.category_id, func.count(Book.id)).group_by(Book.category_id).all())
    category_distribution = [
        {"name": c.name, "count": cat_counts.get(c.id, 0), "color": c.color}
        for c in cats
        if cat_counts.get(c.id, 0) > 0
    ]
    category_distribution.sort(key=lambda x: x["count"], reverse=True)

    # Most borrowed books
    top_book_rows = (
        db.query(Book.id, Book.book_code, Book.title, Book.author, func.count(BookTransaction.id).label("cnt"))
        .join(BookTransaction, BookTransaction.book_id == Book.id)
        .group_by(Book.id)
        .order_by(func.count(BookTransaction.id).desc())
        .limit(5)
        .all()
    )
    most_borrowed_books = [
        {"id": r.id, "book_code": r.book_code, "title": r.title, "author": r.author, "borrow_count": r.cnt}
        for r in top_book_rows
    ]

    # Most active members
    top_member_rows = (
        db.query(
            LibraryMember.id,
            LibraryMember.member_code,
            LibraryMember.full_name,
            LibraryMember.village_name,
            func.count(BookTransaction.id).label("cnt"),
        )
        .join(BookTransaction, BookTransaction.member_id == LibraryMember.id)
        .group_by(LibraryMember.id)
        .order_by(func.count(BookTransaction.id).desc())
        .limit(5)
        .all()
    )
    most_active_members = [
        {
            "id": r.id,
            "member_code": r.member_code,
            "full_name": r.full_name,
            "village_name": r.village_name,
            "borrow_count": r.cnt,
        }
        for r in top_member_rows
    ]

    recent_books = (
        db.query(Book)
        .options(joinedload(Book.category), joinedload(Book.qr_record), joinedload(Book.transactions))
        .order_by(Book.date_added.desc(), Book.id.desc())
        .limit(5)
        .all()
    )
    recent_txs = (
        db.query(BookTransaction)
        .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
        .order_by(BookTransaction.id.desc())
        .limit(8)
        .all()
    )

    return {
        "stats": {
            "total_books": total_books,
            "available_books": available_books,
            "borrowed_books": borrowed_books,
            "overdue_books": overdue_books,
            "lost_books": lost_books,
            "damaged_books": damaged_books,
            "total_members": total_members,
            "active_members": active_members,
            "total_transactions": len(all_txs),
        },
        "settings": {
            "library_name": settings.library_name,
            "default_borrow_days": settings.default_borrow_days,
            "max_books_per_member": settings.max_books_per_member,
        },
        "monthly_circulation": monthly_circulation,
        "category_distribution": category_distribution,
        "most_borrowed_books": most_borrowed_books,
        "most_active_members": most_active_members,
        "recent_books": [serialize_book_public(b) for b in recent_books],
        "recent_transactions": [serialize_register_row(tx) for tx in recent_txs],
    }


# ==================== QR SCANNER LOOKUP ====================
@router.get("/qr/lookup")
def qr_lookup(code: str = Query(..., min_length=1), admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    book = _resolve_book(db, code)
    if not book:
        raise HTTPException(status_code=404, detail=f"No book found matching QR/Code '{code}'.")

    today = date.today()
    settings = get_or_create_settings(db)
    active_tx = next(
        (tx for tx in book.transactions if tx.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE)),
        None,
    )

    active_tx_data = None
    if active_tx and active_tx.member:
        is_overdue = active_tx.due_date < today
        active_tx_data = {
            "transaction_id": active_tx.id,
            "tx_code": active_tx.tx_code,
            "member_id": active_tx.member.id,
            "member_code": active_tx.member.member_code,
            "member_name": active_tx.member.full_name,
            "mobile": active_tx.member.mobile,
            "village_name": active_tx.member.village_name,
            "issue_date": active_tx.issue_date,
            "due_date": active_tx.due_date,
            "renewals_count": active_tx.renewals_count,
            "max_renewals": settings.max_renewals,
            "status": "OVERDUE" if is_overdue else "ISSUED",
            "is_overdue": is_overdue,
            "days_overdue": (today - active_tx.due_date).days if is_overdue else 0,
        }

    return {
        "book": serialize_book_public(book),
        "active_transaction": active_tx_data,
        "suggested_due_date": (today + timedelta(days=settings.default_borrow_days)).isoformat(),
        "default_borrow_days": settings.default_borrow_days,
    }


# ==================== BOOKS MANAGEMENT ====================
@router.post("/books/upload-cover")
async def upload_cover_image(
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
):
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in allowed:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, WEBP, or GIF images are allowed.")

    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Cover image must be smaller than 5 MB.")

    filename = f"{uuid.uuid4().hex}{ext}"
    dest = os.path.join(app_settings.covers_dir, filename)
    with open(dest, "wb") as f:
        f.write(content)

    return {"url": f"/uploads/covers/{filename}"}


@router.post("/books", status_code=status.HTTP_201_CREATED)
def create_book(payload: BookCreate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if payload.category_id:
        cat = db.query(BookCategory).filter(BookCategory.id == payload.category_id).first()
        if not cat:
            raise HTTPException(status_code=400, detail="Selected category does not exist.")

    book_code = next_book_code(db)
    book = Book(
        book_code=book_code,
        title=payload.title.strip(),
        author=payload.author.strip(),
        publisher=payload.publisher.strip() if payload.publisher else None,
        isbn=payload.isbn.strip() if payload.isbn else None,
        category_id=payload.category_id,
        language=payload.language.strip(),
        publication_year=payload.publication_year,
        description=payload.description.strip() if payload.description else None,
        rack_location=payload.rack_location.strip() if payload.rack_location else None,
        cover_image_url=payload.cover_image_url,
        status=BookStatus.AVAILABLE,
    )
    db.add(book)
    db.flush()
    generate_book_qr(db, book)
    log_audit(db, admin, "BOOK_CREATED", "Book", book.book_code, f"Added '{book.title}' by {book.author}")
    db.commit()
    db.refresh(book)
    return serialize_book_public(book)


@router.put("/books/{book_id}")
def update_book(book_id: int, payload: BookUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    data = payload.model_dump(exclude_unset=True)
    if "status" in data and data["status"]:
        try:
            data["status"] = BookStatus(data["status"].upper())
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid book status")

    for k, v in data.items():
        setattr(book, k, v)

    log_audit(db, admin, "BOOK_UPDATED", "Book", book.book_code, f"Updated '{book.title}'")
    db.commit()
    db.refresh(book)
    return serialize_book_public(book)


@router.delete("/books/{book_id}")
def delete_book(book_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    if book.status == BookStatus.BORROWED:
        raise HTTPException(status_code=400, detail="Cannot delete a book that is currently borrowed.")

    code, title = book.book_code, book.title
    db.delete(book)
    log_audit(db, admin, "BOOK_DELETED", "Book", code, f"Deleted '{title}'")
    db.commit()
    return {"ok": True, "deleted_book_code": code}


@router.post("/books/{book_id}/regenerate-qr")
def regenerate_qr(book_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    qr = generate_book_qr(db, book)
    log_audit(db, admin, "QR_REGENERATED", "Book", book.book_code, f"Regenerated QR for '{book.title}'")
    db.commit()
    return {"qr_token": qr.qr_token, "qr_image_url": qr.image_path}


# ==================== ISSUE / RETURN / RENEW ====================
@router.post("/transactions/issue", status_code=status.HTTP_201_CREATED)
def issue_book(payload: IssueBookRequest, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    settings = get_or_create_settings(db)
    book = _resolve_book(db, payload.book_identifier)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found. Check Book ID or QR code.")

    if book.status != BookStatus.AVAILABLE:
        raise HTTPException(
            status_code=400,
            detail=f"This book cannot be issued because its status is '{book.status.value}'.",
        )

    member = _resolve_member(db, payload.member_identifier)
    if not member:
        raise HTTPException(status_code=404, detail="Registered library member not found. Check Member ID or mobile.")

    if member.status != "ACTIVE":
        raise HTTPException(status_code=400, detail="This member account is suspended and cannot borrow books.")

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
            detail=f"{member.full_name} already has {active_count} borrowed book(s) (limit: {settings.max_books_per_member}).",
        )

    today = date.today()
    due_date = payload.custom_due_date or (today + timedelta(days=settings.default_borrow_days))
    if due_date < today:
        raise HTTPException(status_code=400, detail="Due date cannot be in the past.")

    admin_profile = admin.admin_profile
    tx = BookTransaction(
        tx_code=next_tx_code(db),
        book_id=book.id,
        member_id=member.id,
        issue_date=today,
        due_date=due_date,
        status=TransactionStatus.ISSUED,
        notes=payload.notes,
        issued_by_admin_id=admin_profile.id if admin_profile else None,
    )
    book.status = BookStatus.BORROWED
    db.add(tx)
    db.flush()

    db.add(
        Notification(
            user_id=member.user_id,
            member_id=member.id,
            type=NotificationType.ISSUED,
            title=f"Book Issued: {book.title}",
            message=(
                f"'{book.title}' ({book.book_code}) has been issued to you on {today.isoformat()}. "
                f"Please return it on or before {due_date.isoformat()}."
            ),
        )
    )
    log_audit(
        db,
        admin,
        "BOOK_ISSUED",
        "Transaction",
        tx.tx_code,
        f"Issued {book.book_code} ('{book.title}') to {member.full_name} ({member.member_code}), due {due_date.isoformat()}",
    )
    db.commit()
    db.refresh(tx)

    return {
        "message": f"Successfully issued '{book.title}' to {member.full_name}.",
        "transaction": serialize_register_row(tx),
    }


@router.post("/transactions/return")
def return_book(payload: ReturnBookRequest, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    tx = None
    if payload.transaction_id:
        tx = (
            db.query(BookTransaction)
            .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
            .filter(BookTransaction.id == payload.transaction_id)
            .first()
        )
    elif payload.book_identifier:
        book = _resolve_book(db, payload.book_identifier)
        if not book:
            raise HTTPException(status_code=404, detail="Book not found.")
        tx = (
            db.query(BookTransaction)
            .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
            .filter(
                BookTransaction.book_id == book.id,
                BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
            )
            .first()
        )

    if not tx:
        raise HTTPException(status_code=404, detail="No active borrowed transaction found for this book.")

    if tx.status not in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE):
        raise HTTPException(status_code=400, detail="This transaction is already closed.")

    cond = payload.condition_status.upper()
    if cond not in ("RETURNED", "LOST", "DAMAGED"):
        raise HTTPException(status_code=400, detail="Invalid condition status. Use RETURNED, LOST, or DAMAGED.")

    today = date.today()
    admin_profile = admin.admin_profile
    tx.actual_return_date = today
    tx.status = TransactionStatus(cond)
    tx.returned_by_admin_id = admin_profile.id if admin_profile else None
    if payload.notes:
        tx.notes = (f"{tx.notes}\n{payload.notes}").strip() if tx.notes else payload.notes

    if cond == "RETURNED":
        tx.book.status = BookStatus.AVAILABLE
        notif_title = f"Book Returned: {tx.book.title}"
        notif_msg = f"Thank you! '{tx.book.title}' ({tx.book.book_code}) was returned on {today.isoformat()}."
        audit_action = "BOOK_RETURNED"
    elif cond == "LOST":
        tx.book.status = BookStatus.LOST
        notif_title = f"Book Marked Lost: {tx.book.title}"
        notif_msg = f"'{tx.book.title}' ({tx.book.book_code}) has been marked as LOST. Please contact the Panchayat Librarian."
        audit_action = "BOOK_MARKED_LOST"
    else:
        tx.book.status = BookStatus.DAMAGED
        notif_title = f"Book Marked Damaged: {tx.book.title}"
        notif_msg = f"'{tx.book.title}' ({tx.book.book_code}) was returned in DAMAGED condition."
        audit_action = "BOOK_MARKED_DAMAGED"

    db.add(
        Notification(
            user_id=tx.member.user_id,
            member_id=tx.member_id,
            type=NotificationType.RETURNED,
            title=notif_title,
            message=notif_msg,
        )
    )
    log_audit(
        db,
        admin,
        audit_action,
        "Transaction",
        tx.tx_code,
        f"{cond}: {tx.book.book_code} ('{tx.book.title}') from {tx.member.full_name} ({tx.member.member_code})",
    )
    db.commit()
    db.refresh(tx)

    return {
        "message": f"Book '{tx.book.title}' marked as {cond}.",
        "transaction": serialize_register_row(tx),
    }


@router.post("/transactions/renew")
def renew_book(payload: RenewBookRequest, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    settings = get_or_create_settings(db)
    tx = (
        db.query(BookTransaction)
        .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
        .filter(BookTransaction.id == payload.transaction_id)
        .first()
    )
    if not tx or tx.status not in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE):
        raise HTTPException(status_code=404, detail="Active transaction not found.")
    if tx.renewals_count >= settings.max_renewals:
        raise HTTPException(status_code=400, detail=f"Maximum renewals ({settings.max_renewals}) reached for this loan.")

    days = payload.extra_days or settings.default_borrow_days
    base_date = max(tx.due_date, date.today())
    tx.due_date = base_date + timedelta(days=days)
    tx.status = TransactionStatus.ISSUED
    tx.renewals_count += 1
    if payload.notes:
        tx.notes = (f"{tx.notes}\n{payload.notes}").strip() if tx.notes else payload.notes

    db.add(
        Notification(
            user_id=tx.member.user_id,
            member_id=tx.member_id,
            type=NotificationType.RENEWED,
            title=f"Book Renewed: {tx.book.title}",
            message=f"'{tx.book.title}' ({tx.book.book_code}) has been renewed. New due date: {tx.due_date.isoformat()}.",
        )
    )
    log_audit(
        db,
        admin,
        "BOOK_RENEWED",
        "Transaction",
        tx.tx_code,
        f"Renewed {tx.book.book_code} for {tx.member.full_name} to {tx.due_date.isoformat()}",
    )
    db.commit()
    db.refresh(tx)
    return {
        "message": f"Renewed '{tx.book.title}'. New due date: {tx.due_date.isoformat()}.",
        "transaction": serialize_register_row(tx),
    }


@router.get("/transactions")
def list_admin_transactions(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    sync_overdue_and_reminders(db)
    query = db.query(BookTransaction).options(
        joinedload(BookTransaction.book),
        joinedload(BookTransaction.member),
        joinedload(BookTransaction.issued_by_admin),
        joinedload(BookTransaction.returned_by_admin),
    )

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.join(Book).join(LibraryMember).filter(
            or_(
                Book.title.ilike(term),
                Book.book_code.ilike(term),
                LibraryMember.full_name.ilike(term),
                LibraryMember.member_code.ilike(term),
                BookTransaction.tx_code.ilike(term),
            )
        )

    if status and status.upper() != "ALL":
        st = status.upper()
        today = date.today()
        if st == "OVERDUE":
            query = query.filter(
                BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
                BookTransaction.due_date < today,
            )
        elif st == "ISSUED":
            query = query.filter(
                BookTransaction.status == TransactionStatus.ISSUED,
                BookTransaction.due_date >= today,
            )
        else:
            try:
                query = query.filter(BookTransaction.status == TransactionStatus(st))
            except ValueError:
                pass

    txs = query.order_by(BookTransaction.id.desc()).limit(400).all()
    out = []
    for tx in txs:
        row = serialize_register_row(tx)
        row.update({
            "member_id": tx.member_id,
            "member_code": tx.member.member_code if tx.member else "",
            "mobile": tx.member.mobile if tx.member else "",
            "renewals_count": tx.renewals_count,
            "notes": tx.notes,
            "issued_by": tx.issued_by_admin.full_name if tx.issued_by_admin else None,
            "returned_by": tx.returned_by_admin.full_name if tx.returned_by_admin else None,
        })
        out.append(row)
    return out


# ==================== MEMBERS MANAGEMENT ====================
@router.get("/members")
def list_members(search: Optional[str] = Query(None), admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    query = db.query(LibraryMember).options(joinedload(LibraryMember.transactions))
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                LibraryMember.full_name.ilike(term),
                LibraryMember.member_code.ilike(term),
                LibraryMember.mobile.ilike(term),
                LibraryMember.village_name.ilike(term),
            )
        )
    members = query.order_by(LibraryMember.joined_at.desc(), LibraryMember.id.desc()).all()
    today = date.today()
    out = []
    for m in members:
        active = [tx for tx in m.transactions if tx.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE)]
        overdue = [tx for tx in active if tx.due_date < today]
        out.append({
            "id": m.id,
            "member_code": m.member_code,
            "full_name": m.full_name,
            "mobile": m.mobile,
            "village_name": m.village_name,
            "address": m.address,
            "email": m.email,
            "status": m.status,
            "joined_at": m.joined_at,
            "active_borrows": len(active),
            "total_borrows": len(m.transactions),
            "overdue_count": len(overdue),
        })
    return out


@router.post("/members", status_code=status.HTTP_201_CREATED)
def admin_create_member(payload: AdminMemberCreate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    mobile = payload.mobile.strip()
    if db.query(LibraryMember).filter(LibraryMember.mobile == mobile).first():
        raise HTTPException(status_code=409, detail="A member with this mobile number already exists.")

    email = payload.email.strip().lower() if payload.email and payload.email.strip() else None
    if email and db.query(User).filter(User.email.ilike(email)).first():
        raise HTTPException(status_code=409, detail="This email is already in use.")

    member_code = next_member_code(db)
    raw_password = payload.password.strip() if payload.password and payload.password.strip() else "Member@123"
    user = User(
        username=member_code.lower(),
        email=email,
        password_hash=hash_password(raw_password),
        role=UserRole.MEMBER,
        is_active=True,
    )
    db.add(user)
    db.flush()

    member = LibraryMember(
        user_id=user.id,
        member_code=member_code,
        full_name=payload.full_name.strip(),
        mobile=mobile,
        village_name=payload.village_name.strip(),
        address=payload.address.strip(),
        email=email,
        status="ACTIVE",
    )
    db.add(member)
    db.flush()
    log_audit(db, admin, "MEMBER_CREATED", "Member", member_code, f"Registered member '{member.full_name}' ({member.village_name})")
    db.commit()
    return {
        "id": member.id,
        "member_code": member.member_code,
        "full_name": member.full_name,
        "mobile": member.mobile,
        "village_name": member.village_name,
        "address": member.address,
        "email": member.email,
        "status": member.status,
        "joined_at": member.joined_at,
        "default_password_used": raw_password if not payload.password else None,
    }


@router.put("/members/{member_id}")
def admin_update_member(member_id: int, payload: AdminMemberUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    member = db.query(LibraryMember).filter(LibraryMember.id == member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(member, k, v)
    log_audit(db, admin, "MEMBER_UPDATED", "Member", member.member_code, f"Updated member '{member.full_name}' ({member.status})")
    db.commit()
    return {"ok": True, "member_code": member.member_code, "status": member.status}


# ==================== CATEGORIES ====================
@router.post("/categories", status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryCreate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(BookCategory).filter(BookCategory.name.ilike(payload.name.strip())).first():
        raise HTTPException(status_code=409, detail="Category already exists.")
    cat = BookCategory(
        name=payload.name.strip(),
        name_kn=payload.name_kn,
        name_ur=payload.name_ur,
        description=payload.description,
        color=payload.color,
    )
    db.add(cat)
    db.flush()
    log_audit(db, admin, "CATEGORY_CREATED", "Category", str(cat.id), f"Added category '{cat.name}'")
    db.commit()
    return cat


@router.put("/categories/{cat_id}")
def update_category(cat_id: int, payload: CategoryUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    cat = db.query(BookCategory).filter(BookCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(cat, k, v)
    log_audit(db, admin, "CATEGORY_UPDATED", "Category", str(cat.id), f"Updated category '{cat.name}'")
    db.commit()
    return cat


@router.delete("/categories/{cat_id}")
def delete_category(cat_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    cat = db.query(BookCategory).filter(BookCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    name = cat.name
    db.delete(cat)
    log_audit(db, admin, "CATEGORY_DELETED", "Category", str(cat_id), f"Deleted category '{name}'")
    db.commit()
    return {"ok": True}


# ==================== SETTINGS & AUDIT LOGS ====================
@router.get("/settings")
def read_settings(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return get_or_create_settings(db)


@router.put("/settings")
def update_settings(payload: SettingsUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    s = get_or_create_settings(db)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(s, k, v)
    log_audit(db, admin, "SETTINGS_UPDATED", "Settings", "1", f"Updated library settings (borrow days={s.default_borrow_days}, max books={s.max_books_per_member})")
    db.commit()
    db.refresh(s)
    return s


@router.get("/audit-logs")
def list_audit_logs(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(150).all()
    return [
        {
            "id": l.id,
            "admin_name": l.admin_name,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at,
        }
        for l in logs
    ]


# ==================== CSV & PDF REPORTS ====================
@router.get("/reports/{report_type}/{fmt}")
def export_report(
    report_type: str,
    fmt: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    sync_overdue_and_reminders(db)
    settings = get_or_create_settings(db)
    today = date.today()
    rtype = report_type.lower()
    fmt = fmt.lower()
    if fmt not in ("csv", "pdf"):
        raise HTTPException(status_code=400, detail="Format must be csv or pdf.")

    subtitle = f"{settings.library_name} — {settings.village_name}, {settings.district}"

    if rtype == "register":
        txs = (
            db.query(BookTransaction)
            .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
            .order_by(BookTransaction.issue_date.desc(), BookTransaction.id.desc())
            .all()
        )
        title = "Borrowing Register Report"
        headers = ["Txn ID", "Book ID", "Book Title", "Borrower", "Member ID", "Issue Date", "Due Date", "Return Date", "Status"]
        rows = [
            [
                tx.tx_code,
                tx.book.book_code if tx.book else "",
                tx.book.title if tx.book else "",
                tx.member.full_name if tx.member else "",
                tx.member.member_code if tx.member else "",
                tx.issue_date.isoformat() if tx.issue_date else "",
                tx.due_date.isoformat() if tx.due_date else "",
                tx.actual_return_date.isoformat() if tx.actual_return_date else "-",
                "OVERDUE" if (tx.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE) and tx.due_date < today) else tx.status.value,
            ]
            for tx in txs
        ]
        summary = [
            ("Total Transactions", str(len(txs))),
            ("Active", str(sum(1 for t in txs if t.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE)))),
            ("Returned", str(sum(1 for t in txs if t.status == TransactionStatus.RETURNED))),
        ]

    elif rtype == "overdue":
        txs = (
            db.query(BookTransaction)
            .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
            .filter(
                BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
                BookTransaction.due_date < today,
            )
            .order_by(BookTransaction.due_date.asc())
            .all()
        )
        title = "Overdue Books Report"
        headers = ["Txn ID", "Book ID", "Book Title", "Borrower", "Mobile", "Issue Date", "Due Date", "Days Overdue"]
        rows = [
            [
                tx.tx_code,
                tx.book.book_code if tx.book else "",
                tx.book.title if tx.book else "",
                tx.member.full_name if tx.member else "",
                tx.member.mobile if tx.member else "",
                tx.issue_date.isoformat(),
                tx.due_date.isoformat(),
                str((today - tx.due_date).days),
            ]
            for tx in txs
        ]
        summary = [("Total Overdue Books", str(len(txs)))]

    elif rtype == "books":
        books = db.query(Book).options(joinedload(Book.category)).order_by(Book.book_code.asc()).all()
        title = "Complete Books Catalog Report"
        headers = ["Book ID", "Title", "Author", "Category", "Language", "ISBN", "Rack", "Status"]
        rows = [
            [
                b.book_code,
                b.title,
                b.author,
                b.category.name if b.category else "",
                b.language,
                b.isbn or "-",
                b.rack_location or "-",
                b.status.value,
            ]
            for b in books
        ]
        summary = [
            ("Total Books", str(len(books))),
            ("Available", str(sum(1 for b in books if b.status == BookStatus.AVAILABLE))),
            ("Borrowed", str(sum(1 for b in books if b.status == BookStatus.BORROWED))),
        ]

    elif rtype == "members":
        members = db.query(LibraryMember).options(joinedload(LibraryMember.transactions)).order_by(LibraryMember.member_code.asc()).all()
        title = "Registered Library Members Report"
        headers = ["Member ID", "Full Name", "Mobile", "Village", "Status", "Active Borrows", "Total Borrows"]
        rows = [
            [
                m.member_code,
                m.full_name,
                m.mobile,
                m.village_name,
                m.status,
                str(sum(1 for t in m.transactions if t.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE))),
                str(len(m.transactions)),
            ]
            for m in members
        ]
        summary = [("Total Members", str(len(members)))]
    else:
        raise HTTPException(status_code=400, detail="Unknown report type.")

    log_audit(db, admin, "REPORT_EXPORTED", "Report", f"{rtype}.{fmt}", f"Exported {title} as {fmt.upper()}")
    db.commit()

    filename = f"panchayat_library_{rtype}_{today.isoformat()}.{fmt}"
    if fmt == "csv":
        data = build_csv_bytes(headers, rows)
        return Response(
            content=data,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    else:
        data = build_pdf_report(title=title, subtitle=subtitle, headers=headers, rows=rows, summary_pairs=summary)
        return Response(
            content=data,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
