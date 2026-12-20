from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func

from app.database import get_db
from app.models import (
    Book,
    BookStatus,
    BookCategory,
    BookTransaction,
    TransactionStatus,
    LibraryMember,
)
from app.services.library_service import (
    get_or_create_settings,
    sync_overdue_and_reminders,
    serialize_book_public,
    serialize_register_row,
)

router = APIRouter(prefix="/api/public", tags=["Public Portal"])


@router.get("/summary")
def get_public_summary(db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    settings = get_or_create_settings(db)
    today = date.today()

    total_books = db.query(Book).count()
    available_books = db.query(Book).filter(Book.status == BookStatus.AVAILABLE).count()
    borrowed_books = db.query(Book).filter(Book.status == BookStatus.BORROWED).count()
    lost_damaged_books = db.query(Book).filter(Book.status.in_([BookStatus.LOST, BookStatus.DAMAGED])).count()
    overdue_books = (
        db.query(BookTransaction)
        .filter(
            BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
            BookTransaction.due_date < today,
        )
        .count()
    )
    total_members = db.query(LibraryMember).filter(LibraryMember.status == "ACTIVE").count()

    recently_issued = (
        db.query(BookTransaction)
        .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
        .filter(BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]))
        .order_by(BookTransaction.issue_date.desc(), BookTransaction.id.desc())
        .limit(6)
        .all()
    )
    recently_returned = (
        db.query(BookTransaction)
        .options(joinedload(BookTransaction.book), joinedload(BookTransaction.member))
        .filter(BookTransaction.status == TransactionStatus.RETURNED)
        .order_by(BookTransaction.actual_return_date.desc(), BookTransaction.id.desc())
        .limit(6)
        .all()
    )

    return {
        "library": {
            "name": settings.library_name,
            "village_name": settings.village_name,
            "district": settings.district,
            "state": settings.state,
            "default_borrow_days": settings.default_borrow_days,
            "max_books_per_member": settings.max_books_per_member,
        },
        "stats": {
            "total_books": total_books,
            "available_books": available_books,
            "borrowed_books": borrowed_books,
            "overdue_books": overdue_books,
            "lost_damaged_books": lost_damaged_books,
            "total_members": total_members,
        },
        "recently_issued": [serialize_register_row(tx) for tx in recently_issued],
        "recently_returned": [serialize_register_row(tx) for tx in recently_returned],
    }


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(BookCategory).order_by(BookCategory.name.asc()).all()
    counts = dict(
        db.query(Book.category_id, func.count(Book.id))
        .group_by(Book.category_id)
        .all()
    )
    return [
        {
            "id": c.id,
            "name": c.name,
            "name_kn": c.name_kn,
            "name_ur": c.name_ur,
            "description": c.description,
            "color": c.color,
            "book_count": counts.get(c.id, 0),
        }
        for c in cats
    ]


@router.get("/books")
def list_public_books(
    search: Optional[str] = Query(None),
    category_id: Optional[int] = Query(None),
    language: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    sync_overdue_and_reminders(db)
    query = db.query(Book).options(
        joinedload(Book.category),
        joinedload(Book.qr_record),
        joinedload(Book.transactions).joinedload(BookTransaction.member),
    )

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.outerjoin(BookCategory).filter(
            or_(
                Book.title.ilike(term),
                Book.author.ilike(term),
                Book.isbn.ilike(term),
                Book.book_code.ilike(term),
                Book.language.ilike(term),
                BookCategory.name.ilike(term),
            )
        )
    if category_id:
        query = query.filter(Book.category_id == category_id)
    if language and language.lower() != "all":
        query = query.filter(Book.language.ilike(language.strip()))
    if status and status.upper() != "ALL":
        st = status.upper()
        if st == "OVERDUE":
            today = date.today()
            overdue_book_ids = (
                db.query(BookTransaction.book_id)
                .filter(
                    BookTransaction.status.in_([TransactionStatus.ISSUED, TransactionStatus.OVERDUE]),
                    BookTransaction.due_date < today,
                )
                .subquery()
            )
            query = query.filter(Book.id.in_(overdue_book_ids))
        else:
            try:
                query = query.filter(Book.status == BookStatus(st))
            except ValueError:
                pass

    books = query.order_by(Book.date_added.desc(), Book.id.desc()).all()
    return [serialize_book_public(b) for b in books]


@router.get("/books/by-code/{book_code}")
def get_public_book_by_code(book_code: str, db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    code = book_code.strip()
    book = (
        db.query(Book)
        .options(
            joinedload(Book.category),
            joinedload(Book.qr_record),
            joinedload(Book.transactions).joinedload(BookTransaction.member),
        )
        .filter(Book.book_code.ilike(code))
        .first()
    )
    if not book:
        raise HTTPException(status_code=404, detail=f"No book found with ID '{code}'.")
    settings = get_or_create_settings(db)
    data = serialize_book_public(book)
    data["default_borrow_days"] = settings.default_borrow_days
    data["max_books_per_member"] = settings.max_books_per_member
    data["recent_history"] = [serialize_register_row(tx) for tx in book.transactions[:8]]
    return data


@router.get("/books/{book_id}")
def get_public_book_detail(book_id: int, db: Session = Depends(get_db)):
    sync_overdue_and_reminders(db)
    book = (
        db.query(Book)
        .options(
            joinedload(Book.category),
            joinedload(Book.qr_record),
            joinedload(Book.transactions).joinedload(BookTransaction.member),
        )
        .filter(Book.id == book_id)
        .first()
    )
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    data = serialize_book_public(book)
    # Publicly safe history (names & dates ONLY — no mobile/address/email!)
    data["recent_history"] = [serialize_register_row(tx) for tx in book.transactions[:10]]
    return data


@router.get("/register")
def get_public_borrowing_register(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    db: Session = Depends(get_db),
):
    """
    Publicly transparent borrowing register.
    Strictly omits member mobile numbers, addresses, emails, or credentials.
    """
    sync_overdue_and_reminders(db)
    query = db.query(BookTransaction).options(
        joinedload(BookTransaction.book),
        joinedload(BookTransaction.member),
    )

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.join(Book).join(LibraryMember).filter(
            or_(
                Book.title.ilike(term),
                Book.book_code.ilike(term),
                LibraryMember.full_name.ilike(term),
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

    if date_from:
        query = query.filter(BookTransaction.issue_date >= date_from)
    if date_to:
        query = query.filter(BookTransaction.issue_date <= date_to)

    txs = query.order_by(BookTransaction.issue_date.desc(), BookTransaction.id.desc()).limit(250).all()
    return [serialize_register_row(tx) for tx in txs]
