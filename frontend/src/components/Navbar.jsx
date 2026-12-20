import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpenCheck,
  Sun,
  Moon,
  Globe,
  Menu,
  X,
  LogOut,
  UserCircle,
  ShieldCheck,
  Library,
  ClipboardList,
  Home,
  UserPlus,
  LogIn,
} from 'lucide-react'
import { useApp } from '../context/AppContext'

export function Navbar() {
  const { t, theme, toggleTheme, lang, setLang, auth, logout } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    setMobileOpen(false)
    navigate('/')
  }

  const navLinks = [
    { to: '/', label: t.navHome, icon: Home },
    { to: '/catalog', label: t.navCatalog, icon: Library },
    { to: '/register-ledger', label: t.navRegister, icon: ClipboardList },
  ]
  if (auth?.role === 'MEMBER') {
    navLinks.push({ to: '/member', label: t.navMember, icon: UserCircle })
  }
  if (auth?.role === 'ADMIN') {
    navLinks.push({ to: '/admin', label: t.navAdmin, icon: ShieldCheck })
  }

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)

  return (
    <header className="sticky top-0 z-40 no-print bg-white/90 dark:bg-[#0f1a15]/90 backdrop-blur-md border-b border-stone-200 dark:border-emerald-900/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-emeraldgp-800 text-white flex items-center justify-center shadow-sm">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div className="leading-tight hidden sm:block">
              <div className="font-extrabold text-sm md:text-base text-emeraldgp-900 dark:text-emerald-300">
                {t.appTitle}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 font-medium">
                {t.appSubtitle}
              </div>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
                  isActive(to)
                    ? 'bg-emeraldgp-800 text-white shadow-sm'
                    : 'text-slate-700 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-emerald-950/70'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 bg-stone-100 dark:bg-emerald-950/70 rounded-xl px-2 py-1 border border-stone-200 dark:border-emerald-800/50">
              <Globe className="w-3.5 h-3.5 text-emeraldgp-800 dark:text-emerald-300 hidden sm:block" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-emerald-100 focus:outline-none cursor-pointer py-1"
              >
                <option value="en" className="text-slate-900">EN</option>
                <option value="kn" className="text-slate-900">ಕನ್ನಡ</option>
                <option value="ur" className="text-slate-900">اردو</option>
              </select>
            </div>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark/light theme"
              className="w-10 h-10 rounded-xl flex items-center justify-center border border-stone-200 dark:border-emerald-800/50 bg-stone-100 dark:bg-emerald-950/70 text-slate-700 dark:text-emerald-200 hover:bg-stone-200 dark:hover:bg-emerald-900/70 transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Auth buttons (desktop) */}
            <div className="hidden md:flex items-center gap-2">
              {auth ? (
                <div className="flex items-center gap-2 pl-2 border-l border-stone-200 dark:border-emerald-800/60">
                  <div className="text-right leading-tight hidden xl:block">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{auth.display_name}</div>
                    <div className="text-[10px] font-semibold uppercase text-emeraldgp-700 dark:text-emerald-400">
                      {auth.role} {auth.member_code ? `• ${auth.member_code}` : ''}
                    </div>
                  </div>
                  <button onClick={handleLogout} className="btn-secondary min-h-[40px] px-3 py-2 text-xs">
                    <LogOut className="w-4 h-4" />
                    <span>{t.navLogout}</span>
                  </button>
                </div>
              ) : (
                <>
                  <Link to="/register" className="btn-secondary min-h-[40px] px-3.5 py-2 text-xs">
                    <UserPlus className="w-4 h-4" />
                    <span>{t.navJoin}</span>
                  </Link>
                  <Link to="/login" className="btn-primary min-h-[40px] px-4 py-2 text-xs">
                    <LogIn className="w-4 h-4" />
                    <span>{t.navLogin}</span>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu"
              className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center border border-stone-200 dark:border-emerald-800/50 text-slate-700 dark:text-emerald-100"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="lg:hidden pb-4 pt-2 border-t border-stone-200 dark:border-emerald-900/50 space-y-1">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-semibold ${
                  isActive(to)
                    ? 'bg-emeraldgp-800 text-white'
                    : 'text-slate-800 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-emerald-950/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
            <div className="pt-2 border-t border-stone-200 dark:border-emerald-900/50 flex gap-2">
              {auth ? (
                <button onClick={handleLogout} className="btn-secondary w-full">
                  <LogOut className="w-4 h-4" /> {t.navLogout} ({auth.display_name})
                </button>
              ) : (
                <>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-secondary flex-1">
                    {t.navJoin}
                  </Link>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                    {t.navLogin}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
