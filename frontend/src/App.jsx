import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import { Navbar } from './components/Navbar'
import { ToastContainer } from './components/ToastContainer'
import { HomePage } from './pages/HomePage'
import { CatalogPage } from './pages/CatalogPage'
import { PublicRegisterPage } from './pages/PublicRegisterPage'
import { LoginPage } from './pages/LoginPage'
import { MemberRegisterPage } from './pages/MemberRegisterPage'
import { MemberDashboard } from './pages/MemberDashboard'
import { AdminDashboard } from './pages/AdminDashboard'
import { BookScanPage } from './pages/BookScanPage'

function ProtectedRoute({ role, children }) {
  const { auth } = useApp()
  if (!auth) return <Navigate to="/login" replace />
  if (role && auth.role !== role) {
    return <Navigate to={auth.role === 'ADMIN' ? '/admin' : '/member'} replace />
  }
  return children
}

function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/register-ledger" element={<PublicRegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<MemberRegisterPage />} />
          <Route path="/book/:code" element={<BookScanPage />} />
          <Route
            path="/member"
            element={
              <ProtectedRoute role="MEMBER">
                <MemberDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="ADMIN">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="no-print border-t border-stone-200 dark:border-emerald-900/50 py-5 text-center text-xs text-slate-500 dark:text-slate-400 mt-auto">
        Gram Panchayat Digital Library — Transparent Community Knowledge Platform • ಕನ್ನಡ | اردو | English
      </footer>
      <ToastContainer />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    </AppProvider>
  )
}
