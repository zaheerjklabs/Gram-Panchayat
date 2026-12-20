from datetime import date, timedelta
from typing import Optional
from sqlalchemy.orm import Session

from app.models import (
    Book,
    BookStatus,
    BookTransaction,
    TransactionStatus,
    LibraryMember,
    LibrarySettings,
    Notification,
    NotificationType,
    AuditLog,
    User,
)


def get_or_create_settings(db: Session) -> LibrarySettings:
    s = db.query(LibrarySettings).first()
    if not s:
        s = LibrarySettings()
        db.add(s)
        db.commit()
        db.refresh(s)
    return s


def log_audit(
    db: Session,
    admin_user: User,
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    details: Optional[str] = None,
):
    admin_name = admin_user.admin_profile.full_name if admin_user.admin_profile else admin_user.username
    entry = AuditLog(
        admin_user_id=admin_user.id,
        admin_name=admin_name,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=details,
    )
    db.add(entry)


def sync_overdue_and_reminders(db: Session) -> None:
    """
    Update any ISSUED transactions past due_date to OVERDUE and generate
    in-app due-soon / overdue notifications (avoiding duplicate spam).
    """
    today = date.today()
    lib_settings = get_or_create_settings(db)
    soon_cutoff = today + timedelta(days=lib_settings.due_soon_reminder_days)

    active_txs = (
        db.query(BookTransaction)
        .filter(BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]))
        .all()
    )

    changed = False
    for tx in active_txs:
        if tx.due_date < today:
            if tx.status != TransactionStatus.OVERDUE:
                tx.status = TransactionStatus.OVERDUE
                changed = True

            # Check if overdue notification was already created recently for this book
            title = f"Overdue: {tx.book.title}"
            exists = (
                db.query(Notification)
                .filter(
                    Notification.member_id == tx.member_id,
                    Notification.type == NotificationType.OVERDUE,
                    Notification.title == title,
                )
                .first()
            )
            if not exists:
                days = (today - tx.due_date).days
                db.add(
                    Notification(
                        user_id=tx.member.user_id,
                        member_id=tx.member_id,
                        type=NotificationType.OVERDUE,
                        title=title,
                        message=(
                            f"Your borrowed book '{tx.book.title}' ({tx.book.book_code}) "
                            f"was due on {tx.due_date.isoformat()} ({days} day(s) overdue). "
                            f"Please return it to the Panchayat Library soon."
                        ),
                    )
                )
                changed = True

        elif tx.due_date <= soon_cutoff and tx.status == TransactionStatus.ISSUED:
            title = f"Due Soon: {tx.book.title}"
            exists = (
                db.query(Notification)
                .filter(
                    Notification.member_id == tx.member_id,
                    Notification.type == NotificationType.DUE_SOON,
                    Notification.title == title,
                )
                .first()
            )
            if not exists:
                days_left = (tx.due_date - today).days
                when = "today" if days_left == 0 else f"in {days_left} day(s)"
                db.add(
                    Notification(
                        user_id=tx.member.user_id,
                        member_id=tx.member_id,
                        type=NotificationType.DUE_SOON,
                        title=title,
                        message=(
                            f"Reminder: '{tx.book.title}' ({tx.book.book_code}) is due {when} "
                            f"on {tx.due_date.isoformat()}. Return on time or request a renewal."
                        ),
                    )
                )
                changed = True

    if changed:
        db.commit()


def next_book_code(db: Session) -> str:
    last = db.query(Book.id).order_by(Book.id.desc()).first()
    num = (last[0] + 1) if last else 1
    while db.query(Book).filter(Book.book_code == f"GPL-B-{num:04d}").first():
        num += 1
    return f"GPL-B-{num:04d}"


def next_member_code(db: Session) -> str:
    last = db.query(LibraryMember.id).order_by(LibraryMember.id.desc()).first()
    num = (last[0] + 1) if last else 1
    while db.query(LibraryMember).filter(LibraryMember.member_code == f"GPL-M-{num:04d}").first():
        num += 1
    return f"GPL-M-{num:04d}"


def next_tx_code(db: Session) -> str:
    last = db.query(BookTransaction.id).order_by(BookTransaction.id.desc()).first()
    num = (last[0] + 1) if last else 1
    while db.query(BookTransaction).filter(BookTransaction.tx_code == f"TXN-{num:05d}").first():
        num += 1
    return f"TXN-{num:05d}"


def serialize_book_public(book: Book) -> dict:
    today = date.today()
    active_tx = None
    for tx in book.transactions:
        if tx.status in (TransactionStatus.ISSUED, TransactionStatus.OVERDUE):
            active_tx = tx
            break

    borrower_info = None
    if active_tx and active_tx.member:
        tx_status = "OVERDUE" if active_tx.due_date < today else "ISSUED"
        borrower_info = {
            "borrower_name": active_tx.member.full_name,
            "issue_date": active_tx.issue_date,
            "due_date": active_tx.due_date,
            "status": tx_status,
        }

    return {
        "id": book.id,
        "book_code": book.book_code,
        "title": book.title,
        "author": book.author,
        "publisher": book.publisher,
        "isbn": book.isbn,
        "category_id": book.category_id,
        "category_name": book.category.name if book.category else None,
        "category_name_kn": book.category.name_kn if book.category else None,
        "category_name_ur": book.category.name_ur if book.category else None,
        "category_color": book.category.color if book.category else "#0F5132",
        "language": book.language,
        "publication_year": book.publication_year,
        "description": book.description,
        "cover_image_url": book.cover_image_url,
        "rack_location": book.rack_location,
        "status": book.status.value if hasattr(book.status, "value") else str(book.status),
        "date_added": book.date_added,
        "qr_token": book.qr_record.qr_token if book.qr_record else f"GPL|{book.book_code}",
        "qr_image_url": book.qr_record.image_path if book.qr_record else None,
        "current_borrower": borrower_info,
    }


def serialize_register_row(tx: BookTransaction) -> dict:
    today = date.today()
    raw_status = tx.status.value if hasattr(tx.status, "value") else str(tx.status)
    is_overdue = raw_status in ("ISSUED", "OVERDUE") and tx.due_date < today
    if is_overdue:
        raw_status = "OVERDUE"
    days_overdue = (today - tx.due_date).days if is_overdue else 0
    return {
        "id": tx.id,
        "tx_code": tx.tx_code,
        "book_id": tx.book_id,
        "book_code": tx.book.book_code if tx.book else "",
        "book_title": tx.book.title if tx.book else "",
        "borrower_name": tx.member.full_name if tx.member else "",
        "issue_date": tx.issue_date,
        "due_date": tx.due_date,
        "actual_return_date": tx.actual_return_date,
        "status": raw_status,
        "is_overdue": is_overdue,
        "days_overdue": days_overdue,
    }
