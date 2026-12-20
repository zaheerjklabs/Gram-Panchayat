import React, { useEffect, useState, useCallback } from 'react'
import { UserPlus, Search, X, ShieldCheck, Ban } from 'lucide-react'
import { apiFetch } from '../../api/client'
import { useApp } from '../../context/AppContext'

export function AdminMembersTab({ onChange }) {
  const { notify } = useApp()
  const [members, setMembers] = useState([])
  const [search, setSearch] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ full_name: '', mobile: '', village_name: '', address: '', email: '', password: '' })

  const load = useCallback(() => {
    const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''
    apiFetch(`/api/admin/members${q}`).then(setMembers).catch(() => {})
  }, [search])

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  const handleCreate = async (e) => {
    e.preventDefault()
    try {
      const res = await apiFetch('/api/admin/members', { method: 'POST', body: JSON.stringify(form) })
      notify(`Member created! ID: ${res.member_code} ${res.default_password_used ? `(temp pw: ${res.default_password_used})` : ''}`, 'success')
      setShowAdd(false)
      setForm({ full_name: '', mobile: '', village_name: '', address: '', email: '', password: '' })
      load()
      onChange?.()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const toggleStatus = async (m) => {
    const next = m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    await apiFetch(`/api/admin/members/${m.id}`, { method: 'PUT', body: JSON.stringify({ status: next }) })
    notify(`${m.full_name} is now ${next}.`, 'info')
    load()
    onChange?.()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, Member ID, mobile, village..." className="input-field pl-10" />
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <UserPlus className="w-4 h-4" /> Register Member
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 dark:bg-emerald-950/50 text-xs text-slate-600 dark:text-emerald-200">
              <tr>
                <th className="px-4 py-3 text-left font-bold">Member ID</th>
                <th className="px-4 py-3 text-left font-bold">Name & Address</th>
                <th className="px-4 py-3 text-left font-bold">Mobile</th>
                <th className="px-4 py-3 text-left font-bold">Village</th>
                <th className="px-4 py-3 text-left font-bold">Borrowed</th>
                <th className="px-4 py-3 text-left font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-mono text-xs font-bold">{m.member_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold">{m.full_name}</div>
                    <div className="text-xs text-slate-500 max-w-xs truncate">{m.address}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">{m.mobile}</td>
                  <td className="px-4 py-3 text-xs">{m.village_name}</td>
                  <td className="px-4 py-3 text-xs font-bold">
                    {m.active_borrows} active
                    {m.overdue_count > 0 && <span className="text-rose-600 ml-1">({m.overdue_count} overdue)</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${m.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}`}>
                      {m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => toggleStatus(m)} className="btn-secondary min-h-[36px] py-1 px-3 text-xs">
                      {m.status === 'ACTIVE' ? <><Ban className="w-3.5 h-3.5" /> Suspend</> : <><ShieldCheck className="w-3.5 h-3.5" /> Activate</>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Register New Member</h3>
              <button onClick={() => setShowAdd(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="label-text">Full Name *</label><input required className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
                <div><label className="label-text">Mobile *</label><input required className="input-field" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
                <div><label className="label-text">Village *</label><input required className="input-field" value={form.village_name} onChange={(e) => setForm({ ...form, village_name: e.target.value })} /></div>
                <div><label className="label-text">Email (Optional)</label><input type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              </div>
              <div><label className="label-text">Address *</label><textarea required rows={2} className="input-field" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
              <div><label className="label-text">Password (blank = Member@123)</label><input type="text" className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Register Member</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
