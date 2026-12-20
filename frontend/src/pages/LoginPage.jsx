import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogIn, ShieldCheck, UserCircle, Eye, EyeOff } from 'lucide-react'
import { apiFetch } from '../api/client'
import { useApp } from '../context/AppContext'

export function LoginPage() {
  const { t, login, notify } = useApp()
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      })
      login(data)
      notify(`Welcome back, ${data.display_name}!`, 'success')
      navigate(data.role === 'ADMIN' ? '/admin' : '/member')
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (id, pw) => {
    setIdentifier(id)
    setPassword(pw)
    setError('')
  }

  return (
    <div className="max-w-lg mx-auto py-8 pb-16 space-y-6">
      <div className="card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emeraldgp-800 text-white flex items-center justify-center shadow-md">
            <LogIn className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t.memberLoginTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sign in using your Admin username, Member Library ID, mobile number, or email.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-text">Username / Member ID / Mobile / Email</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. admin or GPL-M-0001 or 9876500001"
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">{t.password}</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="input-field pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full text-base min-h-[48px]">
            <LogIn className="w-5 h-5" />
            {loading ? 'Signing in...' : t.navLogin}
          </button>
        </form>

        <div className="text-center text-sm text-slate-600 dark:text-slate-400">
          New village resident?{' '}
          <Link to="/register" className="font-bold text-emeraldgp-800 dark:text-emerald-300 hover:underline">
            {t.becomeMember}
          </Link>
        </div>
      </div>

      {/* Quick Demo Access Box */}
      <div className="card p-5 space-y-3 bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900">
        <p className="text-xs font-extrabold uppercase tracking-wider text-emeraldgp-900 dark:text-emerald-300">
          Quick Demo Credentials (Click to Autofill)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => fillDemo('admin', 'Admin@123')}
            className="text-left p-3 rounded-xl bg-white dark:bg-[#14201a] border border-stone-200 dark:border-emerald-800/60 hover:border-emeraldgp-600 transition flex items-start gap-2.5"
          >
            <ShieldCheck className="w-5 h-5 text-emeraldgp-800 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-slate-900 dark:text-white">Panchayat Admin</div>
              <div className="font-mono text-slate-600 dark:text-slate-300">admin / Admin@123</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => fillDemo('GPL-M-0001', 'Member@123')}
            className="text-left p-3 rounded-xl bg-white dark:bg-[#14201a] border border-stone-200 dark:border-emerald-800/60 hover:border-emeraldgp-600 transition flex items-start gap-2.5"
          >
            <UserCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-slate-900 dark:text-white">Member (Ramesh Patil)</div>
              <div className="font-mono text-slate-600 dark:text-slate-300">GPL-M-0001 / Member@123</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  )
}
