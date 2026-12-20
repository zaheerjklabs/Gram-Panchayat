import React, { useEffect, useState, useCallback } from 'react'
import {
  Bell,
  BookOpen,
  AlertTriangle,
  CheckCheck,
  Printer,
  Calendar,
  MapPin,
  Phone,
  Mail,
  RotateCcw,
} from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'
import { StatusBadge } from '../components/StatusBadge'
import { BookDetailModal } from '../components/BookDetailModal'

export function MemberDashboard() {
  const { t, notify } = useApp()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [returningCode, setReturningCode] = useState('')
  const [selectedBookId, setSelectedBookId] = useState(null)

  const handleReturnBook = async (bookCode, title) => {
    setReturningCode(bookCode)
    try {
      const res = await apiFetch(`/api/member/books/${encodeURIComponent(bookCode)}/return`, {
        method: 'POST',
      })
      notify(res.message || `Returned "${title}"!`, 'success')
      loadDashboard()
    } catch (err) {
      notify(err.message || 'Failed to return book', 'error')
    } finally {
      setReturningCode('')
    }
  }

  const loadDashboard = useCallback(() => {
    setLoading(true)
    apiFetch('/api/member/dashboard')
      .then(setData)
      .catch((err) => notify(err.message || 'Failed to load member dashboard', 'error'))
      .finally(() => setLoading(false))
  }, [notify])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const markRead = async (id) => {
    await apiFetch(`/api/member/notifications/${id}/read`, { method: 'POST' })
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    }))
  }

  const markAllRead = async () => {
    await apiFetch('/api/member/notifications/read-all', { method: 'POST' })
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, is_read: true })),
    }))
    notify('All notifications marked as read.', 'info')
  }

  if (loading) {
    return <div className="py-20 text-center text-slate-500">Loading your library dashboard...</div>
  }
  if (!data) {
    return <div className="py-20 text-center text-rose-600">Could not load member dashboard.</div>
  }

  const { member, rules, active_borrows, history, notifications } = data
  const unreadCount = notifications.filter((n) => !n.is_read).length

  return (
    <div className="space-y-6 pb-12">
      {/* Top Row: Member ID Card + Quota Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 print-area rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-emeraldgp-900 via-emeraldgp-800 to-[#146c43] text-white shadow-lg flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-200">
                Gram Panchayat Digital Library — Member Pass
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">{member.full_name}</h1>
              <div className="text-amber-300 font-mono font-extrabold text-xl mt-1 tracking-wide">
                {member.member_code}
              </div>
            </div>
            <button
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
            >
              <Printer className="w-4 h-4" /> Print Card
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-emerald-100 border-t border-white/15 pt-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="truncate">{member.village_name}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{member.mobile}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="truncate">{member.email || 'No email added'}</span>
            </div>
          </div>
        </div>

        <div className="card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Borrowing Quota</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emeraldgp-800 dark:text-emerald-300 text-xs font-bold">
              {member.status}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-xl bg-stone-50 dark:bg-emerald-950/40">
              <div className="text-2xl font-extrabold text-emeraldgp-800 dark:text-emerald-300">
                {rules.active_count}/{rules.max_books_per_member}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">Active</div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40">
              <div className="text-2xl font-extrabold text-rose-700 dark:text-rose-300">
                {rules.overdue_count}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">Overdue</div>
            </div>
            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40">
              <div className="text-2xl font-extrabold text-sky-700 dark:text-sky-300">
                {rules.total_borrowed_ever}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">Total</div>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Loan period: <span className="font-bold">{rules.default_borrow_days} days</span> • Show Member ID{' '}
            <span className="font-mono font-bold text-slate-800 dark:text-white">{member.member_code}</span> at the library desk.
          </div>
        </div>
      </div>

      {/* Currently Borrowed Books */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emeraldgp-800 dark:text-emerald-400" />
            Currently Borrowed Books ({active_borrows.length})
          </h2>

          {active_borrows.length === 0 ? (
            <div className="card p-8 text-center text-sm text-slate-500">
              You have no active borrowed books right now. Visit the Panchayat library to borrow one!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {active_borrows.map((tx) => (
                <div
                  key={tx.id}
                  className={`card p-5 space-y-3 border-l-4 ${
                    tx.is_overdue ? 'border-l-rose-600' : 'border-l-emeraldgp-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-slate-500">{tx.book_code}</div>
                      <h3 className="font-extrabold text-base text-slate-900 dark:text-white leading-snug">
                        {tx.book_title}
                      </h3>
                    </div>
                    <StatusBadge status={tx.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-stone-100 dark:border-emerald-900/40">
                    <div>
                      <div className="text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> Issued</div>
                      <div className="font-bold">{tx.issue_date}</div>
                    </div>
                    <div>
                      <div className="text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> Due Date</div>
                      <div className={`font-bold ${tx.is_overdue ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                        {tx.due_date}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg ${
                      tx.is_overdue
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                        : tx.days_remaining <= 3
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                        : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    }`}
                  >
                    {tx.is_overdue
                      ? `Overdue by ${tx.days_overdue} day(s) — please return soon!`
                      : tx.days_remaining === 0
                      ? 'Due today!'
                      : `${tx.days_remaining} day(s) remaining`}
                  </div>

                  <button
                    type="button"
                    disabled={returningCode === tx.book_code}
                    onClick={() => handleReturnBook(tx.book_code, tx.book_title)}
                    className="btn-primary w-full min-h-[40px] py-2 text-xs"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {returningCode === tx.book_code ? 'Returning...' : 'Return This Book'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Personal History Table */}
          <div className="pt-2 space-y-3">
            <h2 className="text-lg font-extrabold">My Borrowing History</h2>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-stone-50 dark:bg-emerald-950/50 text-slate-600 dark:text-emerald-200 text-xs">
                    <tr>
                      <th className="text-left px-4 py-3 font-bold">{t.colBookName}</th>
                      <th className="text-left px-4 py-3 font-bold">{t.colIssueDate}</th>
                      <th className="text-left px-4 py-3 font-bold">{t.colDueDate}</th>
                      <th className="text-left px-4 py-3 font-bold">{t.colReturnDate}</th>
                      <th className="text-left px-4 py-3 font-bold">{t.colStatus}</th>
                      <th className="text-right px-4 py-3 font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          {t.noRecordsFound}
                        </td>
                      </tr>
                    ) : (
                      history.map((h) => {
                        const isActive = h.status === 'ISSUED' || h.status === 'OVERDUE'
                        return (
                          <tr
                            key={h.id}
                            onClick={() => setSelectedBookId(h.book_id)}
                            className="cursor-pointer hover:bg-stone-50 dark:hover:bg-emerald-950/30 transition"
                          >
                            <td className="px-4 py-3 font-semibold">{h.book_title}</td>
                            <td className="px-4 py-3 text-xs">{h.issue_date}</td>
                            <td className="px-4 py-3 text-xs">{h.due_date}</td>
                            <td className="px-4 py-3 text-xs">{h.actual_return_date || '—'}</td>
                            <td className="px-4 py-3"><StatusBadge status={h.status} /></td>
                            <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                              {isActive ? (
                                <button
                                  type="button"
                                  disabled={returningCode === h.book_code}
                                  onClick={() => handleReturnBook(h.book_code, h.book_title)}
                                  className="btn-primary min-h-[34px] py-1 px-3 text-xs"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  {returningCode === h.book_code ? '...' : 'Return'}
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Returned</span>
                              )}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications Panel */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-600" />
              Notifications
              {unreadCount > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-rose-600 text-white font-bold">
                  {unreadCount}
                </span>
              )}
            </h2>
            {unreadCount > 0 && (
              <button onClick={markAllRead} className="text-xs font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline flex items-center gap-1">
                <CheckCheck className="w-3.5 h-3.5" /> Read all
              </button>
            )}
          </div>

          <div className="card divide-y divide-stone-100 dark:divide-emerald-900/40 max-h-[540px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && markRead(n.id)}
                  className={`p-4 space-y-1 text-xs cursor-pointer transition ${
                    n.is_read ? 'opacity-75' : 'bg-emerald-50/60 dark:bg-emerald-950/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {n.type === 'OVERDUE' && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                      <span>{n.title}</span>
                    </div>
                    {!n.is_read && <span className="w-2 h-2 rounded-full bg-emeraldgp-600 shrink-0 mt-1" />}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{n.message}</p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      <BookDetailModal
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
        onStatusChange={loadDashboard}
      />
    </div>
  )
}
