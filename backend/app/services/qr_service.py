import os
import qrcode
from qrcode.constants import ERROR_CORRECT_M
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Book, QRCodeRecord

settings = get_settings()


def build_qr_payload(book: Book) -> str:
    """Scannable URL so any phone camera opens the Borrow / Return page directly."""
    base = settings.PUBLIC_APP_URL.rstrip("/")
    return f"{base}/book/{book.book_code}"


def generate_book_qr(db: Session, book: Book) -> QRCodeRecord:
    """Create or regenerate a PNG QR code file and save its DB record."""
    qr_token = build_qr_payload(book)
    filename = f"{book.book_code}.png"
    full_path = os.path.join(settings.qrcodes_dir, filename)

    qr = qrcode.QRCode(
        version=2,
        error_correction=ERROR_CORRECT_M,
        box_size=10,
        border=3,
    )
    qr.add_data(qr_token)
    qr.make(fit=True)

    img = qr.make_image(fill_color="#0F5132", back_color="white")
    img.save(full_path)

    public_url = f"/uploads/qrcodes/{filename}"

    record = db.query(QRCodeRecord).filter(QRCodeRecord.book_id == book.id).first()
    if record:
        record.qr_token = qr_token
        record.image_path = public_url
    else:
        record = QRCodeRecord(
            book_id=book.id,
            qr_token=qr_token,
            image_path=public_url,
        )
        db.add(record)

    db.flush()
    return record
