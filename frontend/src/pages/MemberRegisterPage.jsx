import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus, CheckCircle2, Printer, ArrowRight } from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'

export function MemberRegisterPage() {
  const { t, login, notify } = useApp()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    full_name: '',
    mobile: '',
    village_name: '',
    address: '',
    email: '',
    password: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [createdMember, setCreatedMember] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      login(data)
      setCreatedMember({ ...data, village_name: form.village_name })
      notify(`Registered! Your Library Member ID is ${data.member_code}`, 'success')
    } catch (err) {
      setError(err.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  if (createdMember) {
    return (
      <div className="max-w-lg mx-auto py-8 pb-16 space-y-5">
        <div className="card p-8 text-center space-y-5 print-area">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emeraldgp-800 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Welcome to Panchayat Library!
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Your membership is active. Keep this unique Library Member ID safe.
            </p>
          </div>

          <div className="rounded-2xl p-6 bg-gradient-to-br from-emeraldgp-900 to-emeraldgp-700 text-white text-left space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest opacity-80">
                Gram Panchayat Digital Library Card
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-400/20 text-[10px] font-bold">ACTIVE</span>
            </div>
            <div>
              <div className="text-xs opacity-75">Member Name</div>
              <div className="text-xl font-extrabold">{createdMember.display_name}</div>
            </div>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-xs opacity-75">Library Member ID</div>
                <div className="text-2xl font-mono font-extrabold tracking-wider text-amber-300">
                  {createdMember.member_code}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs opacity-75">Village</div>
                <div className="font-bold text-sm">{createdMember.village_name}</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center no-print">
            <button onClick={() => window.print()} className="btn-secondary">
              <Printer className="w-4 h-4" /> Print Member Card
            </button>
            <button onClick={() => navigate('/member')} className="btn-primary">
              Go to My Dashboard <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto py-8 pb-16">
      <div className="card p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-emeraldgp-800 text-white flex items-center justify-center mb-3">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t.registerTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Register once to receive a unique Library Member ID and borrow physical books from the Panchayat library.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">{t.fullName} *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Anand Desai"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">{t.mobileNumber} *</label>
              <input
                type="tel"
                required
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="10-digit mobile number"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">{t.villageName} *</label>
              <input
                type="text"
                required
                value={form.village_name}
                onChange={(e) => setForm({ ...form, village_name: e.target.value })}
                placeholder="e.g. Shanthinagar"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">{t.emailOptional}</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@example.com"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label-text">{t.address} *</label>
            <textarea
              rows={2}
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="House no., ward, street, landmark"
              className="input-field min-h-[76px]"
            />
          </div>

          <div>
            <label className="label-text">{t.password} * (min 6 characters)</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Create a secure password"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full min-h-[48px] text-base">
            <UserPlus className="w-5 h-5" />
            {loading ? 'Creating Membership...' : 'Register & Get Member ID'}
          </button>
        </form>

        <div className="text-center text-sm text-slate-600 dark:text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline">
            {t.navLogin}
          </Link>
        </div>
      </div>
    </div>
  )
}
