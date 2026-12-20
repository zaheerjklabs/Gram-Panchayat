import React, { useEffect, useState } from 'react'
import { Save, Plus, Trash2, History } from 'lucide-react'
import { apiFetch } from '../../api/client'
import { useApp } from '../../context/AppContext'

export function AdminSettingsTab({ categories, onCategoriesChange }) {
  const { notify } = useApp()
  const [settings, setSettings] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])
  const [catForm, setCatForm] = useState({ name: '', name_kn: '', name_ur: '', color: '#0F5132' })

  useEffect(() => {
    apiFetch('/api/admin/settings').then(setSettings).catch(() => {})
    apiFetch('/api/admin/audit-logs').then(setAuditLogs).catch(() => {})
  }, [])

  const saveSettings = async (e) => {
    e.preventDefault()
    try {
      const updated = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          library_name: settings.library_name,
          village_name: settings.village_name,
          district: settings.district,
          state: settings.state,
          default_borrow_days: Number(settings.default_borrow_days),
          max_books_per_member: Number(settings.max_books_per_member),
          max_renewals: Number(settings.max_renewals),
          due_soon_reminder_days: Number(settings.due_soon_reminder_days),
        }),
      })
      setSettings(updated)
      notify('Library settings updated!', 'success')
      apiFetch('/api/admin/audit-logs').then(setAuditLogs)
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const addCategory = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify(catForm) })
      setCatForm({ name: '', name_kn: '', name_ur: '', color: '#0F5132' })
      notify('Category added!', 'success')
      onCategoriesChange?.()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const deleteCat = async (c) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return
    await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' })
    notify('Category deleted.', 'info')
    onCategoriesChange?.()
  }

  return (
    <div className="space-y-6">
      {/* Library Rules & Settings */}
      {settings && (
        <form onSubmit={saveSettings} className="card p-6 space-y-4">
          <h3 className="text-lg font-extrabold">Library Rules & Panchayat Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="label-text">Library Name</label>
              <input className="input-field" value={settings.library_name} onChange={(e) => setSettings({ ...settings, library_name: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Gram Panchayat / Village</label>
              <input className="input-field" value={settings.village_name} onChange={(e) => setSettings({ ...settings, village_name: e.target.value })} />
            </div>
            <div>
              <label className="label-text">District</label>
              <input className="input-field" value={settings.district} onChange={(e) => setSettings({ ...settings, district: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Default Borrowing Days</label>
              <input type="number" min={1} max={90} className="input-field" value={settings.default_borrow_days} onChange={(e) => setSettings({ ...settings, default_borrow_days: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Max Books per Member</label>
              <input type="number" min={1} max={20} className="input-field" value={settings.max_books_per_member} onChange={(e) => setSettings({ ...settings, max_books_per_member: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Max Renewals Allowed</label>
              <input type="number" min={0} max={10} className="input-field" value={settings.max_renewals} onChange={(e) => setSettings({ ...settings, max_renewals: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Due-Soon Reminder (Days)</label>
              <input type="number" min={1} max={14} className="input-field" value={settings.due_soon_reminder_days} onChange={(e) => setSettings({ ...settings, due_soon_reminder_days: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn-primary"><Save className="w-4 h-4" /> Save Library Settings</button>
        </form>
      )}

      {/* Book Categories Manager */}
      <div className="card p-6 space-y-4">
        <h3 className="text-lg font-extrabold">Manage Book Categories</h3>
        <form onSubmit={addCategory} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input required className="input-field" placeholder="English Name *" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
          <input className="input-field" placeholder="Kannada (ಕನ್ನಡ)" value={catForm.name_kn} onChange={(e) => setCatForm({ ...catForm, name_kn: e.target.value })} />
          <input className="input-field" placeholder="Urdu (اردو)" value={catForm.name_ur} onChange={(e) => setCatForm({ ...catForm, name_ur: e.target.value })} />
          <input type="color" className="input-field h-11 p-1 cursor-pointer" value={catForm.color} onChange={(e) => setCatForm({ ...catForm, color: e.target.value })} />
          <button type="submit" className="btn-primary"><Plus className="w-4 h-4" /> Add</button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-emerald-900/50 bg-stone-50 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{c.name}</div>
                  <div className="text-[10px] text-slate-500 truncate">{c.book_count} books</div>
                </div>
              </div>
              <button onClick={() => deleteCat(c)} className="text-rose-600 hover:bg-rose-100 p-1.5 rounded-lg">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Log */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-emerald-900/50 flex items-center gap-2">
          <History className="w-5 h-5 text-emeraldgp-800 dark:text-emerald-400" />
          <h3 className="font-extrabold text-base">Administrative Audit Log</h3>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-xs">
            <thead className="bg-stone-50 dark:bg-emerald-950/50 sticky top-0">
              <tr>
                <th className="px-4 py-2.5 text-left font-bold">Time</th>
                <th className="px-4 py-2.5 text-left font-bold">Admin</th>
                <th className="px-4 py-2.5 text-left font-bold">Action</th>
                <th className="px-4 py-2.5 text-left font-bold">Entity</th>
                <th className="px-4 py-2.5 text-left font-bold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-semibold whitespace-nowrap">{l.admin_name}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-emeraldgp-800 dark:text-emerald-300">{l.action}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{l.entity_type} {l.entity_id}</td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
