import React, { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2, QrCode, Printer, Search, X, Upload, Download, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { apiFetch, assetUrl } from '../../api/client'
import { useApp } from '../../context/AppContext'
import { StatusBadge } from '../StatusBadge'

const EMPTY_FORM = {
  title: '',
  author: '',
  publisher: '',
  isbn: '',
  category_id: '',
  language: 'English',
  publication_year: new Date().getFullYear(),
  rack_location: '',
  description: '',
  cover_image_url: '',
  status: 'AVAILABLE',
}

export function AdminBooksTab({ categories, onChange }) {
  const { notify } = useApp()
  const [books, setBooks] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingBook, setEditingBook] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [uploading, setUploading] = useState(false)
  const [selectedForPrint, setSelectedForPrint] = useState([])
  const [showPrintModal, setShowPrintModal] = useState(false)
  const [qrPreviewBook, setQrPreviewBook] = useState(null)
  const [qrDataMap, setQrDataMap] = useState({})

  const ensureQrUrl = useCallback(async (book) => {
    if (!book || book.qr_image_url || qrDataMap[book.book_code]) return
    const url = await QRCode.toDataURL(`${window.location.origin}/book/${book.book_code}`, {
      width: 220,
      margin: 2,
      color: { dark: '#0F5132', light: '#FFFFFF' },
    })
    setQrDataMap((prev) => ({ ...prev, [book.book_code]: url }))
  }, [qrDataMap])

  useEffect(() => {
    if (qrPreviewBook) ensureQrUrl(qrPreviewBook)
  }, [qrPreviewBook, ensureQrUrl])

  useEffect(() => {
    if (!showPrintModal) return
    const list = selectedForPrint.length ? books.filter((b) => selectedForPrint.includes(b.id)) : books
    list.forEach((b) => ensureQrUrl(b))
  }, [showPrintModal, selectedForPrint, books, ensureQrUrl])

  const loadBooks = useCallback(() => {
    setLoading(true)
    const params = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''
    apiFetch(`/api/public/books${params}`)
      .then(setBooks)
      .finally(() => setLoading(false))
  }, [search])

  useEffect(() => {
    const t = setTimeout(loadBooks, 200)
    return () => clearTimeout(t)
  }, [loadBooks])

  const openCreate = () => {
    setEditingBook(null)
    setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || '' })
    setShowForm(true)
  }

  const openEdit = (book) => {
    setEditingBook(book)
    setForm({
      title: book.title || '',
      author: book.author || '',
      publisher: book.publisher || '',
      isbn: book.isbn || '',
      category_id: book.category_id || '',
      language: book.language || 'English',
      publication_year: book.publication_year || '',
      rack_location: book.rack_location || '',
      description: book.description || '',
      cover_image_url: book.cover_image_url || '',
      status: book.status || 'AVAILABLE',
    })
    setShowForm(true)
  }

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await apiFetch('/api/admin/books/upload-cover', {
        method: 'POST',
        body: fd,
      })
      setForm((prev) => ({ ...prev, cover_image_url: res.url }))
      notify('Cover image uploaded!', 'success')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const payload = {
      ...form,
      category_id: form.category_id ? Number(form.category_id) : null,
      publication_year: form.publication_year ? Number(form.publication_year) : null,
    }
    try {
      if (editingBook) {
        await apiFetch(`/api/admin/books/${editingBook.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        notify('Book updated successfully!', 'success')
      } else {
        await apiFetch('/api/admin/books', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        notify('Book added & unique QR code generated!', 'success')
      }
      setShowForm(false)
      loadBooks()
      onChange?.()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleDelete = async (book) => {
    if (!window.confirm(`Delete "${book.title}" (${book.book_code})?`)) return
    try {
      await apiFetch(`/api/admin/books/${book.id}`, { method: 'DELETE' })
      notify('Book deleted.', 'info')
      loadBooks()
      onChange?.()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const toggleSelect = (id) => {
    setSelectedForPrint((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const booksToPrint = selectedForPrint.length
    ? books.filter((b) => selectedForPrint.includes(b.id))
    : books

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search books by title, ID, author, ISBN..."
            className="input-field pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowPrintModal(true)} className="btn-secondary">
            <Printer className="w-4 h-4" />
            Print QR Labels ({selectedForPrint.length || 'All'})
          </button>
          <button onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Add New Book
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 dark:bg-emerald-950/50 text-xs text-slate-600 dark:text-emerald-200">
              <tr>
                <th className="px-3 py-3 text-left w-8">
                  <input
                    type="checkbox"
                    checked={books.length > 0 && selectedForPrint.length === books.length}
                    onChange={(e) =>
                      setSelectedForPrint(e.target.checked ? books.map((b) => b.id) : [])
                    }
                  />
                </th>
                <th className="px-4 py-3 text-left font-bold">Book ID</th>
                <th className="px-4 py-3 text-left font-bold">Title & Author</th>
                <th className="px-4 py-3 text-left font-bold">Category</th>
                <th className="px-4 py-3 text-left font-bold">Language</th>
                <th className="px-4 py-3 text-left font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading books...</td></tr>
              ) : books.map((book) => (
                <tr key={book.id} className="hover:bg-stone-50 dark:hover:bg-emerald-950/25">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selectedForPrint.includes(book.id)}
                      onChange={() => toggleSelect(book.id)}
                    />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold whitespace-nowrap">{book.book_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">{book.title}</div>
                    <div className="text-xs text-slate-500">{book.author} {book.rack_location ? `• Rack ${book.rack_location}` : ''}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">{book.category_name}</td>
                  <td className="px-4 py-3 text-xs">{book.language}</td>
                  <td className="px-4 py-3"><StatusBadge status={book.current_borrower?.status === 'OVERDUE' ? 'OVERDUE' : book.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setQrPreviewBook(book)}
                        title="View QR Code"
                        className="p-2 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emeraldgp-800 dark:text-emerald-300"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEdit(book)}
                        title="Edit Book"
                        className="p-2 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(book)}
                        title="Delete Book"
                        className="p-2 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Book Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">{editingBook ? 'Edit Book' : 'Add New Book'}</h3>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-emerald-950">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Book Title *</label>
                  <input required className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </div>
                <div>
                  <label className="label-text">Author Name *</label>
                  <input required className="input-field" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
                </div>
                <div>
                  <label className="label-text">Category</label>
                  <select className="input-field" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label-text">Language *</label>
                  <select className="input-field" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                    <option value="English">English</option>
                    <option value="Kannada">Kannada</option>
                    <option value="Urdu">Urdu</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Publisher</label>
                  <input className="input-field" value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} />
                </div>
                <div>
                  <label className="label-text">ISBN (Optional)</label>
                  <input className="input-field" value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })} />
                </div>
                <div>
                  <label className="label-text">Publication Year</label>
                  <input type="number" className="input-field" value={form.publication_year} onChange={(e) => setForm({ ...form, publication_year: e.target.value })} />
                </div>
                <div>
                  <label className="label-text">Rack / Shelf Location</label>
                  <input className="input-field" placeholder="e.g. A-01" value={form.rack_location} onChange={(e) => setForm({ ...form, rack_location: e.target.value })} />
                </div>
              </div>

              {editingBook && (
                <div>
                  <label className="label-text">Availability Status</label>
                  <select className="input-field" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="BORROWED">BORROWED</option>
                    <option value="LOST">LOST</option>
                    <option value="DAMAGED">DAMAGED</option>
                  </select>
                </div>
              )}

              <div>
                <label className="label-text">Description</label>
                <textarea rows={2} className="input-field min-h-[72px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="btn-secondary cursor-pointer">
                  <Upload className="w-4 h-4" /> {uploading ? 'Uploading...' : 'Upload Cover Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
                </label>
                {form.cover_image_url && (
                  <img src={assetUrl(form.cover_image_url)} alt="Cover preview" className="h-14 w-11 rounded object-cover border" />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">{editingBook ? 'Save Changes' : 'Add Book & Generate QR'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single QR Preview Modal */}
      {qrPreviewBook && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setQrPreviewBook(null)}>
          <div className="card p-6 max-w-sm w-full text-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-extrabold text-lg">{qrPreviewBook.title}</h3>
            <p className="text-xs text-slate-500">{qrPreviewBook.author}</p>
            {(qrPreviewBook.qr_image_url || qrDataMap[qrPreviewBook.book_code]) && (
              <img
                src={assetUrl(qrPreviewBook.qr_image_url) || qrDataMap[qrPreviewBook.book_code]}
                alt="QR Code"
                className="w-52 h-52 mx-auto rounded-xl border bg-white p-2"
              />
            )}
            <div className="font-mono font-extrabold text-emeraldgp-800 dark:text-emerald-300 text-lg">
              {qrPreviewBook.book_code}
            </div>
            <div className="flex flex-col gap-2">
              <Link
                to={`/book/${qrPreviewBook.book_code}`}
                onClick={() => setQrPreviewBook(null)}
                className="btn-amber w-full"
              >
                <ExternalLink className="w-4 h-4" /> Open QR Borrow / Return Page
              </Link>
              <div className="flex gap-2">
                {(qrPreviewBook.qr_image_url || qrDataMap[qrPreviewBook.book_code]) && (
                  <a
                    href={assetUrl(qrPreviewBook.qr_image_url) || qrDataMap[qrPreviewBook.book_code]}
                    download={`${qrPreviewBook.book_code}_QR.png`}
                    className="btn-primary flex-1"
                  >
                    <Download className="w-4 h-4" /> Download PNG
                  </a>
                )}
                <button onClick={() => setQrPreviewBook(null)} className="btn-secondary">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable QR Labels Sheet Modal */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between no-print">
              <h3 className="text-lg font-extrabold">Printable QR Labels Sheet ({booksToPrint.length} books)</h3>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="btn-primary">
                  <Printer className="w-4 h-4" /> Print Sheet
                </button>
                <button onClick={() => setShowPrintModal(false)} className="btn-secondary">Close</button>
              </div>
            </div>
            <div className="print-area grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {booksToPrint.map((b) => (
                <div key={b.id} className="border-2 border-dashed border-emeraldgp-800/50 rounded-xl p-3 text-center bg-white text-slate-900 break-inside-avoid">
                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-emeraldgp-800">
                    Panchayat Digital Library
                  </div>
                  {(b.qr_image_url || qrDataMap[b.book_code]) && (
                    <img
                      src={assetUrl(b.qr_image_url) || qrDataMap[b.book_code]}
                      alt={b.book_code}
                      className="w-24 h-24 mx-auto my-1.5"
                    />
                  )}
                  <div className="font-mono font-extrabold text-xs text-emeraldgp-900">{b.book_code}</div>
                  <div className="font-bold text-[11px] leading-tight line-clamp-2 mt-0.5">{b.title}</div>
                  <div className="text-[9px] text-slate-600 truncate">{b.author}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
