from datetime import datetime, date, timezone
from sqlalchemy import (
    Column, Integer, String, Text, Boolean, DateTime, Date,
    ForeignKey, Enum as SAEnum, UniqueConstraint
)
from sqlalchemy.orm import relationship
import enum
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    MEMBER = "MEMBER"


class BookStatus(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    BORROWED = "BORROWED"
    LOST = "LOST"
    DAMAGED = "DAMAGED"


class TransactionStatus(str, enum.Enum):
    ISSUED = "ISSUED"
    OVERDUE = "OVERDUE"
    RETURNED = "RETURNED"
    LOST = "LOST"
    DAMAGED = "DAMAGED"


class NotificationType(str, enum.Enum):
    DUE_SOON = "DUE_SOON"
    OVERDUE = "OVERDUE"
    ISSUED = "ISSUED"
    RETURNED = "RETURNED"
    RENEWED = "RENEWED"
    SYSTEM = "SYSTEM"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    email = Column(String(200), unique=True, nullable=True, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(SAEnum(UserRole, native_enum=False), nullable=False, default=UserRole.MEMBER)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    member_profile = relationship("LibraryMember", back_populates="user", uselist=False, cascade="all, delete-orphan")
    admin_profile = relationship("Admin", back_populates="user", uselist=False, cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class Admin(Base):
    __tablename__ = "admins"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    employee_code = Column(String(50), unique=True, nullable=False, index=True)
    full_name = Column(String(150), nullable=False)
    designation = Column(String(120), default="Panchayat Librarian", nullable=False)
    phone = Column(String(30), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="admin_profile")
    issued_transactions = relationship(
        "BookTransaction",
        foreign_keys="BookTransaction.issued_by_admin_id",
        back_populates="issued_by_admin",
    )
    returned_transactions = relationship(
        "BookTransaction",
        foreign_keys="BookTransaction.returned_by_admin_id",
        back_populates="returned_by_admin",
    )


class LibraryMember(Base):
    __tablename__ = "library_members"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    member_code = Column(String(40), unique=True, nullable=False, index=True)
    full_name = Column(String(150), nullable=False, index=True)
    mobile = Column(String(20), unique=True, nullable=False, index=True)
    village_name = Column(String(120), nullable=False, index=True)
    address = Column(Text, nullable=False)
    email = Column(String(200), nullable=True)
    status = Column(String(30), default="ACTIVE", nullable=False)  # ACTIVE, SUSPENDED
    joined_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="member_profile")
    transactions = relationship("BookTransaction", back_populates="member")
    notifications = relationship("Notification", back_populates="member", cascade="all, delete-orphan")


class BookCategory(Base):
    __tablename__ = "book_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, nullable=False, index=True)
    name_kn = Column(String(150), nullable=True)
    name_ur = Column(String(150), nullable=True)
    description = Column(Text, nullable=True)
    color = Column(String(20), default="#0F5132", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    books = relationship("Book", back_populates="category")


class Book(Base):
    __tablename__ = "books"

    id = Column(Integer, primary_key=True, index=True)
    book_code = Column(String(40), unique=True, nullable=False, index=True)
    title = Column(String(250), nullable=False, index=True)
    author = Column(String(180), nullable=False, index=True)
    publisher = Column(String(180), nullable=True)
    isbn = Column(String(40), nullable=True, index=True)
    category_id = Column(Integer, ForeignKey("book_categories.id", ondelete="SET NULL"), nullable=True, index=True)
    language = Column(String(60), nullable=False, default="English", index=True)
    publication_year = Column(Integer, nullable=True)
    description = Column(Text, nullable=True)
    cover_image_url = Column(String(500), nullable=True)
    rack_location = Column(String(60), nullable=True)
    status = Column(SAEnum(BookStatus, native_enum=False), nullable=False, default=BookStatus.AVAILABLE, index=True)
    date_added = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    category = relationship("BookCategory", back_populates="books")
    qr_record = relationship("QRCodeRecord", back_populates="book", uselist=False, cascade="all, delete-orphan")
    transactions = relationship("BookTransaction", back_populates="book", order_by="desc(BookTransaction.issue_date)")


class QRCodeRecord(Base):
    __tablename__ = "qr_code_records"

    id = Column(Integer, primary_key=True, index=True)
    book_id = Column(Integer, ForeignKey("books.id", ondelete="CASCADE"), unique=True, nullable=False)
    qr_token = Column(String(120), unique=True, nullable=False, index=True)
    image_path = Column(String(500), nullable=False)
    generated_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    book = relationship("Book", back_populates="qr_record")


class BookTransaction(Base):
    __tablename__ = "book_transactions"

    id = Column(Integer, primary_key=True, index=True)
    tx_code = Column(String(40), unique=True, nullable=False, index=True)
    book_id = Column(Integer, ForeignKey("books.id", ondelete="CASCADE"), nullable=False, index=True)
    member_id = Column(Integer, ForeignKey("library_members.id", ondelete="CASCADE"), nullable=False, index=True)
    issue_date = Column(Date, default=date.today, nullable=False, index=True)
    due_date = Column(Date, nullable=False, index=True)
    actual_return_date = Column(Date, nullable=True)
    status = Column(SAEnum(TransactionStatus, native_enum=False), nullable=False, default=TransactionStatus.ISSUED, index=True)
    renewals_count = Column(Integer, default=0, nullable=False)
    notes = Column(Text, nullable=True)
    issued_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    returned_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    book = relationship("Book", back_populates="transactions")
    member = relationship("LibraryMember", back_populates="transactions")
    issued_by_admin = relationship("Admin", foreign_keys=[issued_by_admin_id], back_populates="issued_transactions")
    returned_by_admin = relationship("Admin", foreign_keys=[returned_by_admin_id], back_populates="returned_transactions")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    member_id = Column(Integer, ForeignKey("library_members.id", ondelete="CASCADE"), nullable=True, index=True)
    type = Column(SAEnum(NotificationType, native_enum=False), nullable=False, default=NotificationType.SYSTEM)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")
    member = relationship("LibraryMember", back_populates="notifications")


class LibrarySettings(Base):
    __tablename__ = "library_settings"

    id = Column(Integer, primary_key=True, index=True)
    library_name = Column(String(200), default="Gram Panchayat Digital Library", nullable=False)
    village_name = Column(String(150), default="Shanthinagar Gram Panchayat", nullable=False)
    district = Column(String(120), default="Belagavi", nullable=False)
    state = Column(String(120), default="Karnataka", nullable=False)
    default_borrow_days = Column(Integer, default=14, nullable=False)
    max_books_per_member = Column(Integer, default=2, nullable=False)
    max_renewals = Column(Integer, default=2, nullable=False)
    due_soon_reminder_days = Column(Integer, default=3, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    admin_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    admin_name = Column(String(150), nullable=True)
    action = Column(String(80), nullable=False, index=True)
    entity_type = Column(String(60), nullable=False)
    entity_id = Column(String(60), nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
