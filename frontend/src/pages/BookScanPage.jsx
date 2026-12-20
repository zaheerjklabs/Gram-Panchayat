import React, { useEffect, useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  RefreshCw,
  BookOpen,
  User,
  Calendar,
  MapPin,
  LogIn,
  AlertTriangle,
  QrCode,
} from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'
import { getCategoryLabel } from '../i18n/translations'
import { BookCover } from '../components/BookCover'
import { StatusBadge } from '../components/StatusBadge'

export function BookScanPage() {
  const { code } = useParams()
  const { auth, login, notify, lang, t } = useApp()

  const [book, setBook] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')

  // Inline quick login for anyone scanning without being signed in
  const [ident, setIdent] = useState('')
  const [password, setPassword] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginErr, setLoginErr] = useState('')

  // Admin quick issue/return state
  const [members, setMembers] = useState([])
  const [selectedMemberCode, setSelectedMemberCode] = useState('')
  const [adminLookup, setAdminLookup] = useState(null)

  const loadBook = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch(`/api/public/books/by-code/${encodeURIComponent(code)}`)
      setBook(data)
    } catch (err) {
      setError(err.message || 'Book not found.')
      setBook(null)
    } finally {
      setLoading(false)
    }
  }, [code])

  const loadAdminData = useCallback(async () => {
    if (auth?.role !== 'ADMIN') return
    try {
      const [mList, lk] = await Promise.all([
        apiFetch('/api/admin/members'),
        apiFetch(`/api/admin/qr/lookup?code=${encodeURIComponent(code)}`),
      ])
      setMembers(mList.filter((m) => m.status === 'ACTIVE'))
      setAdminLookup(lk)
    } catch {
      // ignore
    }
  }, [auth?.role, code])

  useEffect(() => {
    loadBook()
  }, [loadBook])

  useEffect(() => {
    loadAdminData()
  }, [loadAdminData])

  const handleQuickLogin = async (e) => {
    e.preventDefault()
    setLoginErr('')
    setLoginBusy(true)
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: ident.trim(), password }),
      })
      login(data)
      notify(`Signed in as ${data.display_name}!`, 'success')
      setIdent('')
      setPassword('')
    } catch (err) {
      setLoginErr(err.message || 'Invalid credentials')
    } finally {
      setLoginBusy(false)
    }
  }

  const handleMemberBorrow = async () => {
    setSubmitting(true)
    setSuccessMsg('')
    try {
      const res = await apiFetch(`/api/member/books/${encodeURIComponent(book.book_code)}/borrow`, {
        method: 'POST',
      })
      setSuccessMsg(res.message)
      notify(res.message, 'success')
      await loadBook()
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleMemberReturn = async () => {
    setSubmitting(true)
    setSuccessMsg('')
    try {
      const res = await apiFetch(`/api/member/books/${encodeURIComponent(book.book_code)}/return`, {
        method: 'POST',
      })
      setSuccessMsg(res.message)
      notify(res.message, 'success')
      await loadBook()
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAdminIssue = async (e) => {
    e.preventDefault()
    if (!selectedMemberCode.trim()) {
      notify('Please select a registered member.', 'error')
      return
    }
    setSubmitting(true)
    setSuccessMsg('')
    try {
      const res = await apiFetch('/api/admin/transactions/issue', {
        method: 'POST',
        body: JSON.stringify({
          book_identifier: book.book_code,
          member_identifier: selectedMemberCode.trim(),
        }),
      })
      setSuccessMsg(res.message)
      notify(res.message, 'success')
      setSelectedMemberCode('')
      await Promise.all([loadBook(), loadAdminData()])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAdminReturn = async (conditionStatus = 'RETURNED') => {
    if (!adminLookup?.active_transaction) return
    setSubmitting(true)
    setSuccessMsg('')
    try {
      const res = await apiFetch('/api/admin/transactions/return', {
        method: 'POST',
        body: JSON.stringify({
          transaction_id: adminLookup.active_transaction.transaction_id,
          condition_status: conditionStatus,
        }),
      })
      setSuccessMsg(res.message)
      notify(res.message, 'success')
      await Promise.all([loadBook(), loadAdminData()])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAdminRenew = async () => {
    if (!adminLookup?.active_transaction) return
    setSubmitting(true)
    setSuccessMsg('')
    try {
      const res = await apiFetch('/api/admin/transactions/renew', {
        method: 'POST',
        body: JSON.stringify({
          transaction_id: adminLookup.active_transaction.transaction_id,
        }),
      })
      setSuccessMsg(res.message)
      notify(res.message, 'success')
      await Promise.all([loadBook(), loadAdminData()])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center text-slate-500">
        Loading book from QR code...
      </div>
    )
  }

  if (error || !book) {
    return (
      <div className="max-w-lg mx-auto py-14 text-center space-y-4">
        <div className="card p-8 space-y-3">
          <QrCode className="w-12 h-12 mx-auto text-rose-500" />
          <h1 className="text-xl font-extrabold">Book Not Found</h1>
          <p className="text-sm text-slate-500">{error || `Could not find a book for code "${code}".`}</p>
          <Link to="/catalog" className="btn-primary">
            <ArrowLeft className="w-4 h-4" /> Browse Catalog
          </Link>
        </div>
      </div>
    )
  }

  const isAvailable = book.status === 'AVAILABLE'
  const isBorrowed = book.status === 'BORROWED'
  const isOverdue = book.current_borrower?.status === 'OVERDUE'
  const isBorrowedByMe =
    auth?.role === 'MEMBER' &&
    book.current_borrower &&
    book.current_borrower.borrower_name === auth.display_name

  // Expected due date preview for borrow button
  const defaultDays = book.default_borrow_days || 14
  const expectedDue = new Date(Date.now() + defaultDays * 86400000).toISOString().slice(0, 10)

  return (
    <div className="max-w-2xl mx-auto pb-16 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link to="/catalog" className="inline-flex items-center gap-1.5 text-sm font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Catalog
        </Link>
        <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-emerald-950 text-slate-700 dark:text-emerald-200">
          <QrCode className="w-3.5 h-3.5" /> {book.book_code}
        </span>
      </div>

      {/* Book Info Header Card */}
      <div className="card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-5">
          <BookCover book={book} className="w-full sm:w-36 h-48 shrink-0" />
          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={isOverdue ? 'OVERDUE' : book.status} size="lg" />
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 dark:bg-emerald-950 text-slate-700 dark:text-emerald-200">
                {getCategoryLabel(
                  { name: book.category_name, name_kn: book.category_name_kn, name_ur: book.category_name_ur },
                  lang
                )}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">
              {book.title}
            </h1>
            <p className="text-sm font-semibold text-emeraldgp-800 dark:text-emerald-300">
              by {book.author}
            </p>
            {book.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {book.description}
              </p>
            )}
            <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {book.language}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Rack {book.rack_location || '—'}</span>
              {book.isbn && <span>ISBN: {book.isbn}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Action Confirmation Banner */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 text-sm font-bold flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* MAIN QR ACTION CARD */}
      <div
        className={`card p-5 sm:p-6 space-y-4 border-2 ${
          isAvailable
            ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20'
            : isOverdue
            ? 'border-rose-500/60 bg-rose-50/40 dark:bg-rose-950/20'
            : isBorrowed
            ? 'border-amber-500/60 bg-amber-50/40 dark:bg-amber-950/20'
            : 'border-stone-300'
        }`}
      >
        {/* Current Borrower Box (when Borrowed) */}
        {isBorrowed && book.current_borrower && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#14201a] border border-stone-200 dark:border-emerald-900/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/70 text-amber-800 dark:text-amber-200 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-500">Currently Borrowed By</div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  {book.current_borrower.borrower_name}
                </div>
              </div>
            </div>
            <div className="flex gap-4 text-xs">
              <div>
                <div className="text-slate-500 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Issued</div>
                <div className="font-bold">{book.current_borrower.issue_date}</div>
              </div>
              <div>
                <div className="text-slate-500 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Due</div>
                <div className={`font-bold ${isOverdue ? 'text-rose-600' : ''}`}>{book.current_borrower.due_date}</div>
              </div>
            </div>
          </div>
        )}

        {/* CASE 1: BOOK AVAILABLE -> BORROW */}
        {isAvailable && auth?.role === 'MEMBER' && (
          <div className="space-y-3">
            <h2 className="text-lg font-extrabold text-emeraldgp-900 dark:text-emerald-300">
              Borrow This Book
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Signed in as <strong>{auth.display_name}</strong> ({auth.member_code}). Loan period is{' '}
              <strong>{defaultDays} days</strong> (expected return date: <strong>{expectedDue}</strong>).
            </p>
            <button
              onClick={handleMemberBorrow}
              disabled={submitting}
              className="btn-primary w-full min-h-[52px] text-base"
            >
              <CheckCircle2 className="w-5 h-5" />
              {submitting ? 'Borrowing...' : 'Borrow Now'}
            </button>
          </div>
        )}

        {isAvailable && auth?.role === 'ADMIN' && (
          <form onSubmit={handleAdminIssue} className="space-y-3">
            <h2 className="text-lg font-extrabold text-emeraldgp-900 dark:text-emerald-300">
              Issue Book to Member (Admin)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={selectedMemberCode}
                onChange={(e) => setSelectedMemberCode(e.target.value)}
                className="input-field"
                required
              >
                <option value="">-- Select Member --</option>
                {members.map((m) => (
                  <option key={m.id} value={m.member_code}>
                    {m.member_code} — {m.full_name} ({m.active_borrows} active)
                  </option>
                ))}
              </select>
              <button type="submit" disabled={submitting} className="btn-primary min-h-[46px]">
                <CheckCircle2 className="w-5 h-5" />
                {submitting ? 'Issuing...' : 'Issue Book'}
              </button>
            </div>
            <p className="text-xs text-slate-500">Auto due date: <strong>{expectedDue}</strong> ({defaultDays} days)</p>
          </form>
        )}

        {/* CASE 2: BOOK BORROWED -> RETURN / RENEW */}
        {isBorrowed && auth?.role === 'MEMBER' && isBorrowedByMe && (
          <div className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Ready to Return This Book?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Tap below to return <strong>{book.title}</strong> and mark it as Available for other village residents.
            </p>
            <button
              onClick={handleMemberReturn}
              disabled={submitting}
              className="btn-primary w-full min-h-[52px] text-base"
            >
              <RotateCcw className="w-5 h-5" />
              {submitting ? 'Returning...' : 'Return This Book'}
            </button>
          </div>
        )}

        {isBorrowed && auth?.role === 'MEMBER' && !isBorrowedByMe && (
          <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <strong>Currently Unavailable.</strong> This book is borrowed by{' '}
              <strong>{book.current_borrower?.borrower_name}</strong> and is due back on{' '}
              <strong>{book.current_borrower?.due_date}</strong>. Only the borrower or the Panchayat Librarian can return it.
            </div>
          </div>
        )}

        {isBorrowed && auth?.role === 'ADMIN' && adminLookup?.active_transaction && (
          <div className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Admin Return / Renewal Actions
            </h2>
            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => handleAdminReturn('RETURNED')}
                disabled={submitting}
                className="btn-primary flex-1 min-h-[48px]"
              >
                <RotateCcw className="w-5 h-5" /> Confirm Return
              </button>
              <button
                onClick={handleAdminRenew}
                disabled={submitting}
                className="btn-amber min-h-[48px]"
              >
                <RefreshCw className="w-4 h-4" /> Renew (+{defaultDays}d)
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleAdminReturn('DAMAGED')}
                disabled={submitting}
                className="btn-secondary flex-1 text-xs text-orange-700 dark:text-orange-300"
              >
                Mark Damaged
              </button>
              <button
                onClick={() => handleAdminReturn('LOST')}
                disabled={submitting}
                className="btn-secondary flex-1 text-xs text-rose-700 dark:text-rose-300"
              >
                Mark Lost
              </button>
            </div>
          </div>
        )}

        {/* CASE 3: NOT SIGNED IN -> INLINE QUICK SIGN-IN TO BORROW OR RETURN */}
        {(isAvailable || isBorrowed) && !auth && (
          <div className="space-y-3 pt-1">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {isAvailable ? 'Sign In to Borrow This Book' : 'Sign In to Return This Book'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isAvailable
                ? 'Enter your Member ID / mobile number (or Admin login) to borrow right away.'
                : 'Sign in as the borrower or Panchayat Librarian to confirm the return.'}
            </p>
            {loginErr && (
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-semibold">
                {loginErr}
              </div>
            )}
            <form onSubmit={handleQuickLogin} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={ident}
                onChange={(e) => setIdent(e.target.value)}
                placeholder="Member ID / mobile / admin"
                className="input-field"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="input-field"
              />
              <button type="submit" disabled={loginBusy} className="btn-primary">
                <LogIn className="w-4 h-4" /> {loginBusy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => { setIdent('GPL-M-0001'); setPassword('Member@123') }}
                  className="px-2 py-1 rounded bg-white dark:bg-[#14201a] border border-stone-200 dark:border-emerald-800 font-mono text-[11px] hover:border-emeraldgp-600"
                >
                  Demo Member
                </button>
                <button
                  type="button"
                  onClick={() => { setIdent('admin'); setPassword('Admin@123') }}
                  className="px-2 py-1 rounded bg-white dark:bg-[#14201a] border border-stone-200 dark:border-emerald-800 font-mono text-[11px] hover:border-emeraldgp-600"
                >
                  Demo Admin
                </button>
              </div>
              <Link to="/register" className="font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline">
                New resident? Register →
              </Link>
            </div>
          </div>
        )}

        {!isAvailable && !isBorrowed && (
          <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
            This book is currently marked as <strong>{book.status}</strong> and cannot be borrowed.
          </div>
        )}
      </div>

      {/* Recent Public History */}
      {book.recent_history?.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-stone-200 dark:border-emerald-900/50 font-extrabold text-sm">
            Borrowing History (Transparency Log)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-stone-50 dark:bg-emerald-950/50">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">{t.colBorrowerName}</th>
                  <th className="text-left px-4 py-2.5 font-semibold">{t.colIssueDate}</th>
                  <th className="text-left px-4 py-2.5 font-semibold">{t.colDueDate}</th>
                  <th className="text-left px-4 py-2.5 font-semibold">{t.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/30">
                {book.recent_history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5 font-semibold">{h.borrower_name}</td>
                    <td className="px-4 py-2.5">{h.issue_date}</td>
                    <td className="px-4 py-2.5">{h.due_date}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={h.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
