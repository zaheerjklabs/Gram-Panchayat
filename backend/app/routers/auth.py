from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database import get_db
from app.models import User, UserRole, LibraryMember, Notification, NotificationType
from app.schemas import LoginRequest, MemberRegisterRequest, TokenResponse
from app.security import verify_password, hash_password, create_access_token, get_current_user
from app.services.library_service import next_member_code

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(
            or_(
                User.username.ilike(ident),
                User.email.ilike(ident),
            )
        )
        .first()
    )

    # Also allow login by mobile number or Library Member ID (GPL-M-XXXX)
    if not user:
        member = (
            db.query(LibraryMember)
            .filter(
                or_(
                    LibraryMember.mobile == ident,
                    LibraryMember.member_code.ilike(ident),
                )
            )
            .first()
        )
        if member:
            user = member.user

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Please check your ID/username/mobile and password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact the Panchayat Librarian.",
        )

    display_name = user.username
    member_code = None
    if user.role == UserRole.ADMIN and user.admin_profile:
        display_name = user.admin_profile.full_name
    elif user.role == UserRole.MEMBER and user.member_profile:
        display_name = user.member_profile.full_name
        member_code = user.member_profile.member_code
        if user.member_profile.status != "ACTIVE":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your membership is currently suspended. Please contact the Panchayat Librarian.",
            )

    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return TokenResponse(
        access_token=token,
        role=user.role.value,
        display_name=display_name,
        identifier=member_code or user.username,
        member_code=member_code,
        user_id=user.id,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_member(payload: MemberRegisterRequest, db: Session = Depends(get_db)):
    mobile = payload.mobile.strip()
    if db.query(LibraryMember).filter(LibraryMember.mobile == mobile).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A library member is already registered with this mobile number.",
        )
    if payload.email and db.query(User).filter(User.email.ilike(payload.email)).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account already exists with this email address.",
        )

    member_code = next_member_code(db)
    user = User(
        username=member_code.lower(),
        email=payload.email,
        password_hash=hash_password(payload.password),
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
        email=payload.email,
        status="ACTIVE",
    )
    db.add(member)
    db.flush()

    db.add(
        Notification(
            user_id=user.id,
            member_id=member.id,
            type=NotificationType.SYSTEM,
            title="Welcome to Panchayat Digital Library!",
            message=f"Your Library Member ID is {member_code}. Show this ID to the librarian when borrowing books.",
        )
    )
    db.commit()

    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return TokenResponse(
        access_token=token,
        role=user.role.value,
        display_name=member.full_name,
        identifier=member_code,
        member_code=member_code,
        user_id=user.id,
    )


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    data = {
        "user_id": user.id,
        "username": user.username,
        "role": user.role.value,
        "email": user.email,
    }
    if user.role == UserRole.ADMIN and user.admin_profile:
        data.update({
            "display_name": user.admin_profile.full_name,
            "employee_code": user.admin_profile.employee_code,
            "designation": user.admin_profile.designation,
        })
    elif user.role == UserRole.MEMBER and user.member_profile:
        data.update({
            "display_name": user.member_profile.full_name,
            "member_code": user.member_profile.member_code,
            "village_name": user.member_profile.village_name,
        })
    return data
