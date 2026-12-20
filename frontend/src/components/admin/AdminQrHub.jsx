import React, { useState, useEffect } from 'react'
import { QrCode, Search, CheckCircle2, RotateCcw, RefreshCw, AlertTriangle, User, BookOpen } from 'lucide-react'
import { apiFetch } from '../../api/client'
import { useApp } from '../../context/AppContext'
import { QrScannerWidget } from '../QrScannerWidget'
import { StatusBadge } from '../StatusBadge'
import { BookCover } from '../BookCover'

export function AdminQrHub({ onActionSuccess }) {
  const { notify } = useApp()
  const [codeInput, setCodeInput] = useState('')
  const [lookup, setLookup] = useState(null)
  const [loading, setLoading] = useState(false)
  const [members, setMembers] = useState([])
  const [books, setBooks] = useState([])

  // Issue form
  const [memberId, setMemberId] = useState('')
  const [customDueDate, setCustomDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    Promise.all([apiFetch('/api/admin/members'), apiFetch('/api/public/books')])
      .then(([m, b]) => {
        setMembers(m.filter((x) => x.status === 'ACTIVE'))
        setBooks(b)
      })
      .catch(() => {})
  }, [])

  const performLookup = async (rawCode) => {
    const code = (rawCode || codeInput).trim()
    if (!code) return
    setLoading(true)
    setLookup(null)
    try {
      const data = await apiFetch(`/api/admin/qr/lookup?code=${encodeURIComponent(code)}`)
      setLookup(data)
      setCustomDueDate(data.suggested_due_date || '')
      setCodeInput(data.book.book_code)
      notify(`Loaded: ${data.book.title}`, 'info')
    } catch (err) {
      notify(err.message || 'Book not found for that QR code.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleIssue = async (e) => {
    e.preventDefault()
    if (!lookup || !memberId.trim()) {
      notify('Please select or enter a registered Member Library ID.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await apiFetch('/api/admin/transactions/issue', {
        method: 'POST',
        body: JSON.stringify({
          book_identifier: lookup.book.book_code,
          member_identifier: memberId.trim(),
          custom_due_date: customDueDate || null,
          notes: notes || null,
        }),
      })
      notify(res.message, 'success')
      setMemberId('')
      setNotes('')
      await performLookup(lookup.book.book_code)
      onActionSuccess?.()
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReturn = async (conditionStatus = 'RETURNED') => {
    if (!lookup?.active_transaction) return
    setSubmitting(true)
    try {
      const res = await apiFetch('/api/admin/transactions/return', {
        method: 'POST',
        body: JSON.stringify({
          transaction_id: lookup.active_transaction.transaction_id,
          condition_status: conditionStatus,
          notes: notes || null,
        }),
      })
      notify(res.message, 'success')
      setNotes('')
      await performLookup(lookup.book.book_code)
      onActionSuccess?.()
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRenew = async () => {
    if (!lookup?.active_transaction) return
    setSubmitting(true)
    try {
      const res = await apiFetch('/api/admin/transactions/renew', {
        method: 'POST',
        body: JSON.stringify({
          transaction_id: lookup.active_transaction.transaction_id,
          notes: notes || null,
        }),
      })
      notify(res.message, 'success')
      await performLookup(lookup.book.book_code)
      onActionSuccess?.()
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const selectedMember = members.find(
    (m) => m.member_code.toLowerCase() === memberId.trim().toLowerCase() || m.mobile === memberId.trim()
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Camera Scanner + Manual Input */}
      <div className="lg:col-span-5 space-y-4">
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emeraldgp-800 text-white flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">Scan Book QR Code</h2>
              <p className="text-xs text-slate-500">Use mobile camera, webcam, or enter Book ID manually</p>
            </div>
          </div>

          <QrScannerWidget onScan={(txt) => performLookup(txt)} />

          <div className="pt-2 border-t border-stone-100 dark:border-emerald-900/50 space-y-2.5">
            <label className="label-text mb-0">Manual Book ID / QR Payload / ISBN</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && performLookup(codeInput)}
                placeholder="e.g. GPL-B-0001"
                className="input-field font-mono"
              />
              <button
                type="button"
                onClick={() => performLookup(codeInput)}
                disabled={loading}
                className="btn-primary px-4 shrink-0"
              >
                <Search className="w-4 h-4" /> Lookup
              </button>
            </div>

            {/* Helpful quick-test buttons for desktop without camera */}
            <div className="pt-1">
              <p className="text-[11px] font-semibold text-slate-500 mb-1.5">Quick test books:</p>
              <div className="flex flex-wrap gap-1.5">
                {books.slice(0, 6).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => performLookup(b.book_code)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition ${
                      b.status === 'AVAILABLE'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300'
                        : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {b.book_code}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Dynamic Issue / Return Action Panel */}
      <div className="lg:col-span-7">
        {loading ? (
          <div className="card p-16 text-center text-slate-500">Scanning book record...</div>
        ) : !lookup ? (
          <div className="card p-10 sm:p-14 text-center space-y-4 h-full flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-3xl bg-stone-100 dark:bg-emerald-950/60 flex items-center justify-center text-emeraldgp-800 dark:text-emerald-300">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">
              Ready to Issue or Return
            </h3>
            <p className="text-sm text-slate-500 max-w-md">
              Scan any book’s QR code (or pick a quick test Book ID). Available books open the <strong>Issue Form</strong>; borrowed books automatically open the <strong>Return & Renewal Panel</strong>.
            </p>
          </div>
        ) : (
          <div className="card p-6 space-y-5">
            {/* Scanned Book Card */}
            <div className="flex flex-col sm:flex-row gap-4 pb-5 border-b border-stone-200 dark:border-emerald-900/50">
              <BookCover book={lookup.book} className="w-full sm:w-28 h-36 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={lookup.active_transaction?.is_overdue ? 'OVERDUE' : lookup.book.status} size="lg" />
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-emerald-950">
                    {lookup.book.book_code}
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {lookup.book.title}
                </h3>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {lookup.book.author} • {lookup.book.category_name} • {lookup.book.language}
                </p>
                <p className="text-xs text-slate-500">
                  Rack: <span className="font-semibold">{lookup.book.rack_location || 'N/A'}</span> • ISBN:{' '}
                  <span className="font-semibold">{lookup.book.isbn || 'N/A'}</span>
                </p>
              </div>
            </div>

            {/* AVAILABLE -> Issue Flow */}
            {lookup.book.status === 'AVAILABLE' && (
              <form onSubmit={handleIssue} className="space-y-4">
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  This book is available for issuing. Select a registered member below.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label-text">Select Registered Member</label>
                    <select
                      value={memberId}
                      onChange={(e) => setMemberId(e.target.value)}
                      className="input-field"
                    >
                      <option value="">-- Choose Library Member --</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.member_code}>
                          {m.member_code} — {m.full_name} ({m.active_borrows} borrowed)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Or Enter Member ID / Mobile</label>
                    <input
                      type="text"
                      value={memberId}
                      onChange={(e) => setMemberId(e.target.value)}
                      placeholder="e.g. GPL-M-0001"
                      className="input-field font-mono"
                    />
                  </div>
                </div>

                {selectedMember && (
                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-emerald-950/30 border border-stone-200 dark:border-emerald-900 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <User className="w-5 h-5 text-emeraldgp-800 dark:text-emerald-400" />
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{selectedMember.full_name}</div>
                        <div className="text-slate-500">{selectedMember.village_name} • {selectedMember.mobile}</div>
                      </div>
                    </div>
                    <div className="font-bold text-emeraldgp-800 dark:text-emerald-300">
                      Active: {selectedMember.active_borrows} book(s)
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label-text">Expected Return Due Date</label>
                    <input
                      type="date"
                      value={customDueDate}
                      onChange={(e) => setCustomDueDate(e.target.value)}
                      className="input-field"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Default borrowing period: {lookup.default_borrow_days} days
                    </p>
                  </div>
                  <div>
                    <label className="label-text">Optional Note</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Condition / desk note"
                      className="input-field"
                    />
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full min-h-[48px] text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  {submitting ? 'Issuing Book...' : 'Issue Book & Save Transaction'}
                </button>
              </form>
            )}

            {/* BORROWED -> Return / Renew Flow */}
            {lookup.active_transaction && (
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    lookup.active_transaction.is_overdue
                      ? 'bg-rose-50 border-rose-200 dark:bg-rose-950/35 dark:border-rose-800'
                      : 'bg-amber-50 border-amber-200 dark:bg-amber-950/35 dark:border-amber-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Currently Borrowed ({lookup.active_transaction.tx_code})
                    </div>
                    {lookup.active_transaction.is_overdue && (
                      <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                        {lookup.active_transaction.days_overdue} day(s) OVERDUE
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                    <div>
                      <div className="text-slate-500">Borrower</div>
                      <div className="font-bold text-slate-900 dark:text-white">{lookup.active_transaction.member_name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{lookup.active_transaction.member_code}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Mobile / Village</div>
                      <div className="font-semibold">{lookup.active_transaction.mobile}</div>
                      <div className="text-slate-500">{lookup.active_transaction.village_name}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Issue Date</div>
                      <div className="font-bold">{lookup.active_transaction.issue_date}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Due Date</div>
                      <div className="font-bold">{lookup.active_transaction.due_date}</div>
                      <div className="text-[11px] text-slate-500">
                        Renewals: {lookup.active_transaction.renewals_count}/{lookup.active_transaction.max_renewals}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="label-text">Return / Renewal Notes (Optional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Good condition, minor cover crease..."
                    className="input-field"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReturn('RETURNED')}
                    className="btn-primary flex-1 min-h-[48px]"
                  >
                    <RotateCcw className="w-5 h-5" /> Confirm Return (Available)
                  </button>
                  <button
                    type="button"
                    disabled={submitting || lookup.active_transaction.renewals_count >= lookup.active_transaction.max_renewals}
                    onClick={handleRenew}
                    className="btn-amber min-h-[48px]"
                  >
                    <RefreshCw className="w-4 h-4" /> Renew (+{lookup.default_borrow_days}d)
                  </button>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReturn('DAMAGED')}
                    className="btn-secondary flex-1 text-xs text-orange-700 dark:text-orange-300"
                  >
                    Mark as Damaged
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReturn('LOST')}
                    className="btn-secondary flex-1 text-xs text-rose-700 dark:text-rose-300"
                  >
                    Mark as Lost
                  </button>
                </div>
              </div>
            )}

            {/* LOST / DAMAGED notice */}
            {!lookup.active_transaction && lookup.book.status !== 'AVAILABLE' && (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
                This book is currently marked as <strong>{lookup.book.status}</strong>. Update its status in the Books Management tab when repaired or replaced.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
