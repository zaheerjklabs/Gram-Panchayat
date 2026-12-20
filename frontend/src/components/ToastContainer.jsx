import React from 'react'
import { CheckCircle2, AlertCircle, X, Info } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function ToastContainer() {
  const { toasts, dismissToast } = useApp()
  if (!toasts.length) return null

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full px-3 sm:px-0 no-print">
      {toasts.map((toast) => {
        const isErr = toast.type === 'error'
        const isInfo = toast.type === 'info'
        const Icon = isErr ? AlertCircle : isInfo ? Info : CheckCircle2
        const cls = isErr
          ? 'bg-rose-700 text-white border-rose-600'
          : isInfo
          ? 'bg-slate-800 text-white border-slate-700'
          : 'bg-emeraldgp-800 text-white border-emeraldgp-700'

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl border shadow-lg text-sm font-medium ${cls}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1 leading-snug">{toast.message}</div>
            <button onClick={() => dismissToast(toast.id)} className="opacity-75 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
