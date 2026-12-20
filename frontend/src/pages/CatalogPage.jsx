import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Filter, X, User, Calendar } from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'
import { getCategoryLabel } from '../i18n/translations'
import { BookCover } from '../components/BookCover'
import { StatusBadge } from '../components/StatusBadge'
import { BookDetailModal } from '../components/BookDetailModal'

export function CatalogPage() {
  const { t, lang } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()

  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedBookId, setSelectedBookId] = useState(null)

  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [categoryId, setCategoryId] = useState(searchParams.get('category') || '')
  const [language, setLanguage] = useState('All')
  const [status, setStatus] = useState('ALL')

  useEffect(() => {
    apiFetch('/api/public/categories').then(setCategories).catch(() => {})
  }, [])

  const loadBooks = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (categoryId) params.set('category_id', categoryId)
    if (language && language !== 'All') params.set('language', language)
    if (status && status !== 'ALL') params.set('status', status)

    apiFetch(`/api/public/books?${params.toString()}`)
      .then(setBooks)
      .catch(() => setBooks([]))
      .finally(() => setLoading(false))
  }, [search, categoryId, language, status])

  useEffect(() => {
    const timer = setTimeout(loadBooks, 200)
    return () => clearTimeout(timer)
  }, [loadBooks])

  const clearAll = () => {
    setSearch('')
    setCategoryId('')
    setLanguage('All')
    setStatus('ALL')
    setSearchParams({})
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t.navCatalog}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Search all village library books by title, author, category, language, or ISBN.
          </p>
        </div>
        <div className="text-sm font-bold text-emeraldgp-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-900">
          {books.length} {books.length === 1 ? 'Book' : 'Books'}
        </div>
      </div>

      {/* Filters Panel */}
      <div className="card p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="input-field pl-10"
          />
        </div>

        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input-field">
          <option value="">{t.allCategories}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {getCategoryLabel(c, lang)} ({c.book_count})
            </option>
          ))}
        </select>

        <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input-field">
          <option value="All">{t.allLanguages}</option>
          <option value="English">English</option>
          <option value="Kannada">ಕನ್ನಡ (Kannada)</option>
          <option value="Urdu">اردو (Urdu)</option>
        </select>

        <div className="flex gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field flex-1">
            <option value="ALL">{t.allStatuses}</option>
            <option value="AVAILABLE">{t.statusAvailable}</option>
            <option value="BORROWED">{t.statusBorrowed}</option>
            <option value="OVERDUE">{t.statusOverdue}</option>
          </select>
          {(search || categoryId || language !== 'All' || status !== 'ALL') && (
            <button onClick={clearAll} title={t.clearFilters} className="btn-secondary px-3">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Books Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card p-4 h-80 animate-pulse bg-stone-100 dark:bg-emerald-950/30" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <Filter className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="font-bold text-slate-700 dark:text-slate-200">{t.noBooksFound}</p>
          <button onClick={clearAll} className="btn-secondary">{t.clearFilters}</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {books.map((book) => (
            <div
              key={book.id}
              onClick={() => setSelectedBookId(book.id)}
              className="card p-4 flex flex-col gap-3 cursor-pointer hover:shadow-lg hover:border-emeraldgp-600 transition group"
            >
              <BookCover book={book} className="w-full h-44" />

              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={book.current_borrower?.status === 'OVERDUE' ? 'OVERDUE' : book.status} />
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {book.rack_location ? `Rack ${book.rack_location}` : book.language}
                  </span>
                </div>

                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-2 group-hover:text-emeraldgp-800 dark:group-hover:text-emerald-300">
                  {book.title}
                </h3>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                  {book.author}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {getCategoryLabel({ name: book.category_name, name_kn: book.category_name_kn, name_ur: book.category_name_ur }, lang)}
                </p>
              </div>

              {book.current_borrower ? (
                <div className="pt-2.5 border-t border-stone-100 dark:border-emerald-900/40 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300 truncate">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{book.current_borrower.borrower_name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.dueOn}: {book.current_borrower.due_date}</span>
                  </div>
                </div>
              ) : (
                <div className="pt-2.5 border-t border-stone-100 dark:border-emerald-900/40 text-xs font-semibold text-emeraldgp-800 dark:text-emerald-300 flex items-center justify-between">
                  <span>{t.viewDetails}</span>
                  <span className="font-mono text-[10px] opacity-70">{book.book_code}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <BookDetailModal
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
        onStatusChange={loadBooks}
      />
    </div>
  )
}
