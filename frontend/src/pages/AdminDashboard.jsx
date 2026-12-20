import React, { useEffect, useState, useCallback } from 'react'
import {
  LayoutDashboard,
  QrCode,
  BookOpen,
  Users,
  ArrowLeftRight,
  FileDown,
  Settings,
  CheckCircle2,
  BookMarked,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  Award,
  Search,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { apiFetch, downloadFile } from '../api/client'
import { useApp } from '../context/AppContext'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { AdminQrHub } from '../components/admin/AdminQrHub'
import { AdminBooksTab } from '../components/admin/AdminBooksTab'
import { AdminMembersTab } from '../components/admin/AdminMembersTab'
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab'

export function AdminDashboard() {
  const { notify, theme } = useApp()
  const [tab, setTab] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])
  const [txSearch, setTxSearch] = useState('')
  const [txStatus, setTxStatus] = useState('ALL')

  const loadOverview = useCallback(() => {
    apiFetch('/api/admin/overview').then(setOverview).catch((e) => notify(e.message, 'error'))
  }, [notify])

  const loadCategories = useCallback(() => {
    apiFetch('/api/public/categories').then(setCategories).catch(() => {})
  }, [])

  const loadTransactions = useCallback(() => {
    const params = new URLSearchParams()
    if (txSearch.trim()) params.set('search', txSearch.trim())
    if (txStatus !== 'ALL') params.set('status', txStatus)
    apiFetch(`/api/admin/transactions?${params.toString()}`).then(setTransactions).catch(() => {})
  }, [txSearch, txStatus])

  useEffect(() => {
    loadOverview()
    loadCategories()
  }, [loadOverview, loadCategories])

  useEffect(() => {
    if (tab === 'transactions') {
      const t = setTimeout(loadTransactions, 180)
      return () => clearTimeout(t)
    }
  }, [tab, loadTransactions])

  const quickReturn = async (txId, cond = 'RETURNED') => {
    try {
      const res = await apiFetch('/api/admin/transactions/return', {
        method: 'POST',
        body: JSON.stringify({ transaction_id: txId, condition_status: cond }),
      })
      notify(res.message, 'success')
      loadTransactions()
      loadOverview()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const quickRenew = async (txId) => {
    try {
      const res = await apiFetch('/api/admin/transactions/renew', {
        method: 'POST',
        body: JSON.stringify({ transaction_id: txId }),
      })
      notify(res.message, 'success')
      loadTransactions()
      loadOverview()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const exportReport = async (type, fmt) => {
    try {
      await downloadFile(
        `/api/admin/reports/${type}/${fmt}`,
        `panchayat_library_${type}.${fmt}`
      )
      notify(`Downloaded ${type.toUpperCase()} report (${fmt.toUpperCase()})!`, 'success')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'qr', label: 'QR Issue / Return', icon: QrCode },
    { id: 'books', label: 'Books & QR Labels', icon: BookOpen },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
    { id: 'reports', label: 'Reports & Export', icon: FileDown },
    { id: 'settings', label: 'Settings & Logs', icon: Settings },
  ]

  const stats = overview?.stats || {}
  const chartText = theme === 'dark' ? '#d1fae5' : '#334155'

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Panchayat Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage books, QR code scanning, members, borrowing rules, and reports.
          </p>
        </div>
        <button onClick={() => setTab('qr')} className="btn-primary">
          <QrCode className="w-5 h-5" /> Open QR Scanner
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-print">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition shrink-0 ${
              tab === id
                ? 'bg-emeraldgp-800 text-white shadow-sm'
                : 'bg-white dark:bg-[#14201a] text-slate-700 dark:text-emerald-100 border border-stone-200 dark:border-emerald-900/60 hover:border-emeraldgp-600'
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="Total Books" value={stats.total_books} icon={BookOpen} tone="emerald" />
            <StatCard label="Available" value={stats.available_books} icon={CheckCircle2} tone="sky" />
            <StatCard label="Borrowed" value={stats.borrowed_books} icon={BookMarked} tone="amber" />
            <StatCard label="Overdue" value={stats.overdue_books} icon={AlertTriangle} tone="rose" />
            <StatCard label="Members" value={stats.active_members} icon={Users} tone="purple" subtitle={`${stats.total_members || 0} total`} />
          </div>

          {/* Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5 space-y-4">
              <h3 className="font-extrabold text-base">Monthly Book Circulation</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.monthly_circulation || []}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="month" tick={{ fill: chartText, fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: chartText, fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="issued" name="Issued" fill="#0F5132" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="returned" name="Returned" fill="#D97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 space-y-4">
              <h3 className="font-extrabold text-base">Category-wise Book Distribution</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={overview?.category_distribution || []}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      innerRadius={45}
                      paddingAngle={2}
                    >
                      {(overview?.category_distribution || []).map((entry, idx) => (
                        <Cell key={idx} fill={entry.color || '#0F5132'} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Most Borrowed & Most Active */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-200 dark:border-emerald-900/50 flex items-center gap-2 font-extrabold">
                <Award className="w-5 h-5 text-amber-600" /> Most Borrowed Books
              </div>
              <div className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                {(overview?.most_borrowed_books || []).map((b) => (
                  <div key={b.id} className="px-5 py-3 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-bold">{b.title}</div>
                      <div className="text-xs text-slate-500">{b.author} • {b.book_code}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emeraldgp-800 dark:text-emerald-300 text-xs font-extrabold">
                      {b.borrow_count}x
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-200 dark:border-emerald-900/50 flex items-center gap-2 font-extrabold">
                <Users className="w-5 h-5 text-emeraldgp-800 dark:text-emerald-400" /> Most Active Members
              </div>
              <div className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                {(overview?.most_active_members || []).map((m) => (
                  <div key={m.id} className="px-5 py-3 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-bold">{m.full_name}</div>
                      <div className="text-xs text-slate-500">{m.village_name} • {m.member_code}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 text-xs font-extrabold">
                      {m.borrow_count} books
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR SCAN HUB */}
      {tab === 'qr' && <AdminQrHub onActionSuccess={loadOverview} />}

      {/* BOOKS MANAGEMENT */}
      {tab === 'books' && <AdminBooksTab categories={categories} onChange={() => { loadOverview(); loadCategories(); }} />}

      {/* MEMBERS MANAGEMENT */}
      {tab === 'members' && <AdminMembersTab onChange={loadOverview} />}

      {/* TRANSACTIONS */}
      {tab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input value={txSearch} onChange={(e) => setTxSearch(e.target.value)} placeholder="Search by book, member, ID..." className="input-field pl-10" />
            </div>
            <select value={txStatus} onChange={(e) => setTxStatus(e.target.value)} className="input-field w-44">
              <option value="ALL">All Statuses</option>
              <option value="ISSUED">Issued</option>
              <option value="OVERDUE">Overdue</option>
              <option value="RETURNED">Returned</option>
              <option value="LOST">Lost</option>
              <option value="DAMAGED">Damaged</option>
            </select>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-stone-50 dark:bg-emerald-950/50 text-xs">
                  <tr>
                    <th className="px-4 py-3 text-left font-bold">Txn / Book</th>
                    <th className="px-4 py-3 text-left font-bold">Member</th>
                    <th className="px-4 py-3 text-left font-bold">Issue / Due</th>
                    <th className="px-4 py-3 text-left font-bold">Status</th>
                    <th className="px-4 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3">
                        <div className="font-bold">{tx.book_title}</div>
                        <div className="text-xs font-mono text-slate-500">{tx.tx_code} • {tx.book_code}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{tx.borrower_name}</div>
                        <div className="text-xs text-slate-500">{tx.member_code} • {tx.mobile}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>Issued: {tx.issue_date}</div>
                        <div className={tx.is_overdue ? 'text-rose-600 font-bold' : ''}>Due: {tx.due_date}</div>
                        {tx.actual_return_date && <div className="text-emeraldgp-700">Ret: {tx.actual_return_date}</div>}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={tx.status} /></td>
                      <td className="px-4 py-3 text-right">
                        {(tx.status === 'ISSUED' || tx.status === 'OVERDUE') ? (
                          <div className="flex justify-end gap-1.5">
                            <button onClick={() => quickReturn(tx.id)} className="btn-primary min-h-[34px] py-1 px-2.5 text-xs">
                              <RotateCcw className="w-3.5 h-3.5" /> Return
                            </button>
                            <button onClick={() => quickRenew(tx.id)} className="btn-amber min-h-[34px] py-1 px-2.5 text-xs">
                              <RefreshCw className="w-3.5 h-3.5" /> Renew
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Closed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORTS & EXPORT */}
      {tab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { key: 'register', title: 'Borrowing Register Report', desc: 'Complete issue, due, return dates, and transaction statuses.' },
            { key: 'overdue', title: 'Overdue Books Report', desc: 'All currently overdue loans with borrower mobile numbers for follow-up.' },
            { key: 'books', title: 'Complete Books Catalog', desc: 'Inventory list with Book ID, title, author, category, rack, and status.' },
            { key: 'members', title: 'Registered Members Directory', desc: 'All Panchayat library members with village and borrowing counts.' },
          ].map((r) => (
            <div key={r.key} className="card p-6 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-extrabold text-lg">{r.title}</h3>
                <p className="text-sm text-slate-500 mt-1">{r.desc}</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => exportReport(r.key, 'csv')} className="btn-secondary flex-1">
                  <FileDown className="w-4 h-4" /> Export CSV
                </button>
                <button onClick={() => exportReport(r.key, 'pdf')} className="btn-primary flex-1">
                  <FileDown className="w-4 h-4" /> Export PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SETTINGS & AUDIT LOG */}
      {tab === 'settings' && <AdminSettingsTab categories={categories} onCategoriesChange={loadCategories} />}
    </div>
  )
}
