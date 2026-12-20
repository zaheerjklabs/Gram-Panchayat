import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  CheckCircle2,
  BookMarked,
  AlertTriangle,
  Users,
  Search,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  QrCode,
} from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'
import { getCategoryLabel } from '../i18n/translations'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { BookDetailModal } from '../components/BookDetailModal'

export function HomePage() {
  const { t, lang } = useApp()
  const navigate = useNavigate()
  const [summary, setSummary] = useState(null)
  const [categories, setCategories] = useState([])
  const [searchText, setSearchText] = useState('')
  const [selectedBookId, setSelectedBookId] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([apiFetch('/api/public/summary'), apiFetch('/api/public/categories')])
      .then(([sum, cats]) => {
        setSummary(sum)
        setCategories(cats)
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    navigate(`/catalog${searchText.trim() ? `?q=${encodeURIComponent(searchText.trim())}` : ''}`)
  }

  const stats = summary?.stats || {}
  const lib = summary?.library || {}

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emeraldgp-900 via-emeraldgp-800 to-[#1a5f42] text-white p-6 sm:p-10 shadow-lg">
        <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute -left-16 -bottom-24 w-64 h-64 rounded-full bg-amber-400/10 pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>
              {lib.village_name || 'Shanthinagar Gram Panchayat'} • {lib.district || 'Belagavi'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
            {t.heroTitle}
          </h1>
          <p className="text-emerald-100 text-base sm:text-lg max-w-2xl leading-relaxed">
            {t.heroDesc}
          </p>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:ring-4 focus:ring-amber-400/50 shadow-md"
              />
            </div>
            <button
              type="submit"
              className="min-h-[52px] px-7 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm sm:text-base transition shadow-md inline-flex items-center justify-center gap-2"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
          </form>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-semibold transition"
            >
              <BookOpen className="w-4 h-4" /> {t.browseBooks}
            </Link>
            <Link
              to="/register-ledger"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-semibold transition"
            >
              <QrCode className="w-4 h-4" /> {t.viewRegister}
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/40 text-sm font-semibold transition"
            >
              <UserPlus className="w-4 h-4" /> {t.becomeMember}
            </Link>
          </div>
        </div>
      </section>

      {/* Live Transparency Stats */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label={t.totalBooks} value={stats.total_books} icon={BookOpen} tone="emerald" />
        <StatCard label={t.availableBooks} value={stats.available_books} icon={CheckCircle2} tone="sky" />
        <StatCard label={t.borrowedBooks} value={stats.borrowed_books} icon={BookMarked} tone="amber" />
        <StatCard label={t.overdueBooks} value={stats.overdue_books} icon={AlertTriangle} tone="rose" />
        <StatCard label={t.totalMembers} value={stats.total_members} icon={Users} tone="purple" />
      </section>

      {/* Borrowing Rules Strip */}
      <section className="card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/70">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Default Borrowing Period: </span>
            <span className="font-extrabold text-emeraldgp-900 dark:text-emerald-300">
              {lib.default_borrow_days || 14} Days
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Max Books per Member: </span>
            <span className="font-extrabold text-emeraldgp-900 dark:text-emerald-300">
              {lib.max_books_per_member || 2} Books
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Languages: </span>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              ಕನ್ನಡ • اردو • English
            </span>
          </div>
        </div>
        <Link to="/register-ledger" className="text-sm font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline inline-flex items-center gap-1">
          {t.viewRegister} <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      {/* Categories Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Browse by Category
          </h2>
          <Link to="/catalog" className="text-sm font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline inline-flex items-center gap-1">
            All Categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/catalog?category=${cat.id}`}
              className="card p-4 hover:border-emeraldgp-600 hover:shadow-md transition flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color || '#0F5132' }}
                />
                <span className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate group-hover:text-emeraldgp-800 dark:group-hover:text-emerald-300">
                  {getCategoryLabel(cat, lang)}
                </span>
              </div>
              <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-stone-100 dark:bg-emerald-950 text-slate-600 dark:text-emerald-300 shrink-0">
                {cat.book_count}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recently Issued & Returned */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-200 dark:border-emerald-900/50 flex items-center justify-between">
            <h3 className="font-extrabold text-base flex items-center gap-2">
              <BookMarked className="w-5 h-5 text-amber-600" />
              {t.recentlyIssued}
            </h3>
            <Link to="/register-ledger?status=ISSUED" className="text-xs font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-stone-100 dark:divide-emerald-900/40">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading...</div>
            ) : !summary?.recently_issued?.length ? (
              <div className="p-8 text-center text-sm text-slate-500">{t.noRecordsFound}</div>
            ) : (
              summary.recently_issued.map((row) => (
                <button
                  key={row.id}
                  onClick={() => setSelectedBookId(row.book_id)}
                  className="w-full text-left px-5 py-3.5 hover:bg-stone-50 dark:hover:bg-emerald-950/30 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {row.book_title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.borrowedBy} <span className="font-semibold text-slate-700 dark:text-slate-200">{row.borrower_name}</span> • {t.dueOn} {row.due_date}
                    </div>
                  </div>
                  <StatusBadge status={row.status} />
                </button>
              ))
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-200 dark:border-emerald-900/50 flex items-center justify-between">
            <h3 className="font-extrabold text-base flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-emeraldgp-700 dark:text-emerald-400" />
              {t.recentlyReturned}
            </h3>
            <Link to="/register-ledger?status=RETURNED" className="text-xs font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-stone-100 dark:divide-emerald-900/40">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading...</div>
            ) : !summary?.recently_returned?.length ? (
              <div className="p-8 text-center text-sm text-slate-500">{t.noRecordsFound}</div>
            ) : (
              summary.recently_returned.map((row) => (
                <button
                  key={row.id}
                  onClick={() => setSelectedBookId(row.book_id)}
                  className="w-full text-left px-5 py-3.5 hover:bg-stone-50 dark:hover:bg-emerald-950/30 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {row.book_title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Returned by <span className="font-semibold text-slate-700 dark:text-slate-200">{row.borrower_name}</span> • {row.actual_return_date}
                    </div>
                  </div>
                  <StatusBadge status={row.status} />
                </button>
              ))
            )}
          </div>
        </div>
      </section>

      <BookDetailModal
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
        onStatusChange={() => {
          apiFetch('/api/public/summary').then(setSummary).catch(() => {})
        }}
      />
    </div>
  )
}
