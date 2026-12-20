import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, ShieldCheck, X } from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'
import { StatusBadge } from '../components/StatusBadge'
import { BookDetailModal } from '../components/BookDetailModal'

export function PublicRegisterPage() {
  const { t } = useApp()
  const [searchParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(searchParams.get('status') || 'ALL')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedBookId, setSelectedBookId] = useState(null)

  const loadRows = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (status && status !== 'ALL') params.set('status', status)
    if (dateFrom) params.set('date_from', dateFrom)
    if (dateTo) params.set('date_to', dateTo)

    apiFetch(`/api/public/register?${params.toString()}`)
      .then(setRows)
      .catch(() => setRows([]))
      .finally(() => setLoading(false))
  }, [search, status, dateFrom, dateTo])

  useEffect(() => {
    const timer = setTimeout(loadRows, 200)
    return () => clearTimeout(timer)
  }, [loadRows])

  const clearFilters = () => {
    setSearch('')
    setStatus('ALL')
    setDateFrom('')
    setDateTo('')
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {t.publicRegisterTitle}
        </h1>
        <div className="inline-flex items-start gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emeraldgp-700 dark:text-emerald-400" />
          <span>{t.publicRegisterNote}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by book name, Book ID, or borrower name..."
            className="input-field pl-10"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
          <option value="ALL">{t.allStatuses}</option>
          <option value="ISSUED">{t.statusIssued}</option>
          <option value="OVERDUE">{t.statusOverdue}</option>
          <option value="RETURNED">{t.statusReturned}</option>
          <option value="LOST">{t.statusLost}</option>
          <option value="DAMAGED">{t.statusDamaged}</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="input-field"
          aria-label="From Date"
        />
        <div className="flex gap-2">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="input-field flex-1"
            aria-label="To Date"
          />
          {(search || status !== 'ALL' || dateFrom || dateTo) && (
            <button onClick={clearFilters} title={t.clearFilters} className="btn-secondary px-3">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Required Public Borrowing Register Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-emeraldgp-800 text-white">
              <tr>
                <th className="text-left px-5 py-3.5 font-bold">{t.colBookName}</th>
                <th className="text-left px-5 py-3.5 font-bold">{t.colBorrowerName}</th>
                <th className="text-left px-5 py-3.5 font-bold whitespace-nowrap">{t.colIssueDate}</th>
                <th className="text-left px-5 py-3.5 font-bold whitespace-nowrap">{t.colDueDate}</th>
                <th className="text-left px-5 py-3.5 font-bold">{t.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    Loading public register...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    {t.noRecordsFound}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedBookId(row.book_id)}
                    className={`cursor-pointer transition hover:bg-stone-50 dark:hover:bg-emerald-950/30 ${
                      row.is_overdue ? 'bg-rose-50/40 dark:bg-rose-950/15' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900 dark:text-white">{row.book_title}</div>
                      <div className="text-xs font-mono text-slate-500">{row.book_code}</div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-800 dark:text-slate-100">
                      {row.borrower_name}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {row.issue_date}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className={`font-semibold ${row.is_overdue ? 'text-rose-700 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'}`}>
                        {row.due_date}
                      </div>
                      {row.is_overdue && (
                        <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                          {row.days_overdue} day(s) overdue
                        </div>
                      )}
                      {row.actual_return_date && (
                        <div className="text-[11px] text-slate-500">
                          Returned: {row.actual_return_date}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BookDetailModal
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
        onStatusChange={loadRows}
      />
    </div>
  )
}
