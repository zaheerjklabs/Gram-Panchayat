# Panchayat Digital Library – Book Management & Tracking System

A complete, modern, responsive, full-stack **Gram Panchayat Digital Library Management Platform** with public transparency dashboard, QR code generation & scanning, member self-service dashboard, and full admin analytics & reporting.

## Features

- **Public Transparency Portal (No Login Required)**
  - Live library stats: Total Books, Available, Borrowed, Overdue, Registered Members.
  - Full searchable & filterable Book Catalog (title, author, category, language, ISBN, availability).
  - Public Borrowing Register (`Book Name | Borrower Name | Issue Date | Due Date | Status`) — strictly hides members' mobile numbers, emails, and addresses.
  - Recently Issued & Recently Returned feeds.
  - Multi-language UI: **English | ಕನ್ನಡ (Kannada) | اردو (Urdu with RTL layout)**.
  - Light & Dark themes with large, rural-friendly controls.
- **Registered Library Members**
  - Self-registration issuing a unique Library Member ID (`GPL-M-XXXX`) with printable membership card.
  - Personal dashboard with currently borrowed books, due-date countdowns, overdue alerts, notifications (mark read / mark all read), and complete borrowing history.
- **Panchayat Library Administrator**
  - Secure JWT + bcrypt role-based authentication and full **Admin Audit Log**.
  - **QR Code Scan Hub** (`html5-qrcode` camera/webcam scanner + manual fallback): scan an available book to issue it to a member, or scan a borrowed book to confirm return, renew, or mark lost/damaged.
  - Complete Book CRUD with cover image upload, automatic PNG QR code generation, and **Printable QR Labels Sheet**.
  - Member registration, edit, suspend/activate management.
  - Recharts analytics: **Monthly Book Circulation** & **Category-wise Book Distribution**, Most Borrowed Books, Most Active Members.
  - One-click **CSV & PDF Exports** for Borrowing Register, Overdue Report, Books Catalog, and Members Directory.
  - Configurable borrowing rules (default 14 days, max books per member, max renewals, due-soon reminder window) and multilingual category management.

## Demo Credentials

| Role | Login ID / Mobile / Email | Password |
|---|---|---|
| **Panchayat Admin** | `admin` | `Admin@123` |
| **Member (has active + overdue book)** | `GPL-M-0001` or `9876500001` | `Member@123` |
| **Member** | `GPL-M-0002` or `9876500002` | `Member@123` |

## Quick Start (Local Development)

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- By default, the backend uses SQLite (`library.db`) for zero-config startup and automatically creates all tables and realistic sample data (12 categories, 20 books with generated QR codes, 6 members, historical + active + overdue transactions).
- To use **PostgreSQL**, set `DATABASE_URL` in `backend/.env`:
  ```env
  DATABASE_URL=postgresql+psycopg2://panchayat:password@localhost:5432/panchayat_library
  ```
- API Docs: http://localhost:8000/docs

### 2. Frontend (React + Vite + Tailwind)

```powershell
cd frontend
npm install
npm run dev
```

- Open http://localhost:5173

## Docker Deployment (PostgreSQL + FastAPI + Nginx)

```bash
docker compose up --build -d
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000/docs
- PostgreSQL runs with persistent volume `pgdata` and uploads with `uploads_data`.
