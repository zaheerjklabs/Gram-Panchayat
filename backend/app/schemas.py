from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel, Field, field_validator


# --- Auth ---
class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=2, max_length=150, description="Username, email, mobile number, or Member ID")
    password: str = Field(..., min_length=4, max_length=128)


class MemberRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    mobile: str = Field(..., min_length=8, max_length=20)
    village_name: str = Field(..., min_length=2, max_length=120)
    address: str = Field(..., min_length=4, max_length=500)
    email: Optional[str] = None
    password: str = Field(..., min_length=6, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, v):
        if v is None or (isinstance(v, str) and v.strip() == ""):
            return None
        return v.strip().lower()


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    display_name: str
    identifier: str
    member_code: Optional[str] = None
    user_id: int


# --- Category ---
class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    name_kn: Optional[str] = None
    name_ur: Optional[str] = None
    description: Optional[str] = None
    color: str = "#0F5132"


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    name_kn: Optional[str] = None
    name_ur: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None


class CategoryOut(BaseModel):
    id: int
    name: str
    name_kn: Optional[str] = None
    name_ur: Optional[str] = None
    description: Optional[str] = None
    color: str
    book_count: int = 0

    model_config = {"from_attributes": True}


# --- Book ---
class BookCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    author: str = Field(..., min_length=1, max_length=180)
    publisher: Optional[str] = None
    isbn: Optional[str] = None
    category_id: Optional[int] = None
    language: str = "English"
    publication_year: Optional[int] = Field(None, ge=1800, le=2100)
    description: Optional[str] = None
    rack_location: Optional[str] = None
    cover_image_url: Optional[str] = None


class BookUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=250)
    author: Optional[str] = Field(None, min_length=1, max_length=180)
    publisher: Optional[str] = None
    isbn: Optional[str] = None
    category_id: Optional[int] = None
    language: Optional[str] = None
    publication_year: Optional[int] = Field(None, ge=1800, le=2100)
    description: Optional[str] = None
    rack_location: Optional[str] = None
    cover_image_url: Optional[str] = None
    status: Optional[str] = None


class CurrentBorrowerPublic(BaseModel):
    borrower_name: str
    issue_date: date
    due_date: date
    status: str


class PublicBookOut(BaseModel):
    id: int
    book_code: str
    title: str
    author: str
    publisher: Optional[str] = None
    isbn: Optional[str] = None
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    category_name_kn: Optional[str] = None
    category_name_ur: Optional[str] = None
    category_color: Optional[str] = None
    language: str
    publication_year: Optional[int] = None
    description: Optional[str] = None
    cover_image_url: Optional[str] = None
    rack_location: Optional[str] = None
    status: str
    date_added: datetime
    qr_token: Optional[str] = None
    qr_image_url: Optional[str] = None
    current_borrower: Optional[CurrentBorrowerPublic] = None


class PublicRegisterRow(BaseModel):
    id: int
    tx_code: str
    book_id: int
    book_code: str
    book_title: str
    borrower_name: str
    issue_date: date
    due_date: date
    actual_return_date: Optional[date] = None
    status: str
    is_overdue: bool = False
    days_overdue: int = 0


# --- Member ---
class AdminMemberCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    mobile: str = Field(..., min_length=8, max_length=20)
    village_name: str = Field(..., min_length=2, max_length=120)
    address: str = Field(..., min_length=4, max_length=500)
    email: Optional[str] = None
    password: Optional[str] = None


class AdminMemberUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile: Optional[str] = Field(None, min_length=8, max_length=20)
    village_name: Optional[str] = Field(None, min_length=2, max_length=120)
    address: Optional[str] = Field(None, min_length=4, max_length=500)
    email: Optional[str] = None
    status: Optional[str] = None


class MemberAdminOut(BaseModel):
    id: int
    member_code: str
    full_name: str
    mobile: str
    village_name: str
    address: str
    email: Optional[str] = None
    status: str
    joined_at: datetime
    active_borrows: int = 0
    total_borrows: int = 0
    overdue_count: int = 0


# --- Transactions ---
class IssueBookRequest(BaseModel):
    book_identifier: str = Field(..., description="Book ID code (GPL-B-0001) or QR token")
    member_identifier: str = Field(..., description="Member Library ID (GPL-M-0001)")
    custom_due_date: Optional[date] = None
    notes: Optional[str] = None


class ReturnBookRequest(BaseModel):
    book_identifier: Optional[str] = None
    transaction_id: Optional[int] = None
    condition_status: str = Field("RETURNED", description="RETURNED, LOST, or DAMAGED")
    notes: Optional[str] = None


class RenewBookRequest(BaseModel):
    transaction_id: int
    extra_days: Optional[int] = Field(None, ge=1, le=60)
    notes: Optional[str] = None


# --- Settings ---
class SettingsUpdate(BaseModel):
    library_name: Optional[str] = None
    village_name: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    default_borrow_days: Optional[int] = Field(None, ge=1, le=90)
    max_books_per_member: Optional[int] = Field(None, ge=1, le=20)
    max_renewals: Optional[int] = Field(None, ge=0, le=10)
    due_soon_reminder_days: Optional[int] = Field(None, ge=1, le=14)
