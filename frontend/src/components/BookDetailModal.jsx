import React, { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  BookOpen,
  MapPin,
  Calendar,
  Hash,
  User,
  QrCode,
  Building2,
  ExternalLink,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react'
import { apiFetch, assetUrl } from '../api/client'
import { useApp } from '../context/AppContext'
import { getCategoryLabel } from '../i18n/translations'
import { BookCover } from './BookCover'
import { StatusBadge } from './StatusBadge'

export function BookDetailModal({ bookId, onClose, onStatusChange }) {
  const { lang, t, auth, notify } = useApp()
  const [book, setBook] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const loadBook = useCallback(() => {
    if (!bookId) return
    setLoading(true)
    apiFetch(`/api/public/books/${bookId}`)
      .then(setBook)
      .catch(() => setBook(null))
      .finally(() => setLoading(false))
  }, [bookId])

  useEffect(() => {
    loadBook()
  }, [loadBook])

  if (!bookId) return null

  const isBorrowed = book?.status === 'BORROWED'
  const isAvailable = book?.status === 'AVAILABLE'
  const isBorrowedByMe =
    auth?.role === 'MEMBER' &&
    book?.current_borrower &&
    book.current_borrower.borrower_name === auth.display_name

  const handleDirectReturn = async () => {
    if (!book) return
    setBusy(true)
    try {
      let res
      if (auth?.role === 'ADMIN') {
        res = await apiFetch('/api/admin/transactions/return', {
          method: 'POST',
          body: JSON.stringify({
            book_identifier: book.book_code,
            condition_status: 'RETURNED',
          }),
        })
      } else {
        res = await apiFetch(`/api/member/books/${encodeURIComponent(book.book_code)}/return`, {
          method: 'POST',
        })
      }
      notify(res.message || 'Book returned successfully!', 'success')
      loadBook()
      onStatusChange?.()
    } catch (err) {
      notify(err.message || 'Could not return book.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDirectBorrow = async () => {
    if (!book) return
    setBusy(true)
    try {
      const res = await apiFetch(`/api/member/books/${encodeURIComponent(book.book_code)}/borrow`, {
        method: 'POST',
      })
      notify(res.message || 'Book borrowed!', 'success')
      loadBook()
      onStatusChange?.()
    } catch (err) {
      notify(err.message || 'Could not borrow book.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-stone-100 dark:bg-emerald-950 flex items-center justify-center hover:bg-stone-200 dark:hover:bg-emerald-900"
        >
          <X className="w-5 h-5" />
        </button>

        {loading ? (
          <div className="py-16 text-center text-slate-500">Loading book details...</div>
        ) : !book ? (
          <div className="py-16 text-center text-rose-600">Could not load book details.</div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3">
                <BookCover book={book} className="w-full h-56" />
                {book.qr_image_url && (
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-emerald-950/40 border border-stone-200 dark:border-emerald-900/60 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <img src={assetUrl(book.qr_image_url)} alt="Book QR" className="w-16 h-16 rounded-lg bg-white p-1" />
                      <div className="text-xs">
                        <div className="font-bold flex items-center gap-1 text-emeraldgp-800 dark:text-emerald-300">
                          <QrCode className="w-3.5 h-3.5" /> {book.book_code}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                          Scan to borrow or return instantly
                        </div>
                      </div>
                    </div>

                    {/* Direct Borrow / Return Action */}
                    {isBorrowed && (auth?.role === 'ADMIN' || isBorrowedByMe) ? (
                      <button
                        type="button"
                        onClick={handleDirectReturn}
                        disabled={busy}
                        className="btn-primary w-full min-h-[40px] py-2 text-xs"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {busy ? 'Returning...' : 'Return This Book'}
                      </button>
                    ) : isAvailable && auth?.role === 'MEMBER' ? (
                      <button
                        type="button"
                        onClick={handleDirectBorrow}
                        disabled={busy}
                        className="btn-primary w-full min-h-[40px] py-2 text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {busy ? 'Borrowing...' : 'Borrow Now'}
                      </button>
                    ) : (
                      <Link
                        to={`/book/${book.book_code}`}
                        onClick={onClose}
                        className="btn-primary w-full min-h-[38px] py-2 text-xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {isAvailable ? 'Borrow This Book' : 'Return / Manage Book'}
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div className="md:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  <StatusBadge status={book.current_borrower?.status === 'OVERDUE' ? 'OVERDUE' : book.status} size="lg" />
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-100 dark:bg-emerald-950 text-slate-700 dark:text-emerald-200">
                    {getCategoryLabel({ name: book.category_name, name_kn: book.category_name_kn, name_ur: book.category_name_ur }, lang)}
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">
                    {book.title}
                  </h2>
                  <p className="text-base font-medium text-emeraldgp-800 dark:text-emerald-300 mt-1">
                    by {book.author}
                  </p>
                </div>

                {book.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {book.description}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs bg-stone-50 dark:bg-emerald-950/30 p-4 rounded-xl border border-stone-200/80 dark:border-emerald-900/50">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="text-slate-500">Book ID / ISBN</div>
                      <div className="font-bold">{book.book_code} {book.isbn ? `• ${book.isbn}` : ''}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="text-slate-500">Language</div>
                      <div className="font-bold">{book.language}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="text-slate-500">Publisher</div>
                      <div className="font-bold">{book.publisher || '—'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="text-slate-500">Rack / Year</div>
                      <div className="font-bold">{book.rack_location || '—'} • {book.publication_year || '—'}</div>
                    </div>
                  </div>
                </div>

                {book.current_borrower && (
                  <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 flex items-center justify-center">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 uppercase">
                            {t.borrowedBy}
                          </div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {book.current_borrower.borrower_name}
                          </div>
                        </div>
                      </div>
                      <div className="text-xs flex items-center gap-4">
                        <div>
                          <div className="text-slate-500 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {t.colIssueDate}</div>
                          <div className="font-bold">{book.current_borrower.issue_date}</div>
                        </div>
                        <div>
                          <div className="text-slate-500 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {t.colDueDate}</div>
                          <div className="font-bold">{book.current_borrower.due_date}</div>
                        </div>
                      </div>
                    </div>

                    {/* Prominent Return Option right next to borrower info */}
                    {(auth?.role === 'ADMIN' || isBorrowedByMe) ? (
                      <button
                        type="button"
                        onClick={handleDirectReturn}
                        disabled={busy}
                        className="btn-primary w-full min-h-[42px] text-sm"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {busy ? 'Returning Book...' : 'Return This Book'}
                      </button>
                    ) : (
                      <Link
                        to={`/book/${book.book_code}`}
                        onClick={onClose}
                        className="btn-amber w-full min-h-[42px] text-sm"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Sign In & Return This Book
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>

            {book.recent_history?.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-emerald-200 mb-2">
                  Recent Borrowing History (Public Transparency Log)
                </h3>
                <div className="overflow-x-auto border border-stone-200 dark:border-emerald-900/50 rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-stone-50 dark:bg-emerald-950/50 text-slate-600 dark:text-emerald-200">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">{t.colBorrowerName}</th>
                        <th className="text-left px-3 py-2 font-semibold">{t.colIssueDate}</th>
                        <th className="text-left px-3 py-2 font-semibold">{t.colDueDate}</th>
                        <th className="text-left px-3 py-2 font-semibold">{t.colReturnDate}</th>
                        <th className="text-left px-3 py-2 font-semibold">{t.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/30">
                      {book.recent_history.map((h) => (
                        <tr key={h.id}>
                          <td className="px-3 py-2 font-semibold">{h.borrower_name}</td>
                          <td className="px-3 py-2">{h.issue_date}</td>
                          <td className="px-3 py-2">{h.due_date}</td>
                          <td className="px-3 py-2">{h.actual_return_date || '—'}</td>
                          <td className="px-3 py-2"><StatusBadge status={h.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
