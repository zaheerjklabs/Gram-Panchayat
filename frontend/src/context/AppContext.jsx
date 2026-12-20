import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { translations } from '../i18n/translations'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('gpl_theme') || 'light')
  const [lang, setLang] = useState(() => localStorage.getItem('gpl_lang') || 'en')
  const [auth, setAuth] = useState(() => {
    try {
      const raw = localStorage.getItem('gpl_auth')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem('gpl_theme', theme)
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = lang === 'ur' ? 'rtl' : 'ltr'
    localStorage.setItem('gpl_lang', lang)
  }, [lang])

  const login = useCallback((authPayload) => {
    setAuth(authPayload)
    localStorage.setItem('gpl_auth', JSON.stringify(authPayload))
  }, [])

  const logout = useCallback(() => {
    setAuth(null)
    localStorage.removeItem('gpl_auth')
  }, [])

  const notify = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4200)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const t = translations[lang] || translations.en

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
        lang,
        setLang,
        t,
        auth,
        login,
        logout,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
