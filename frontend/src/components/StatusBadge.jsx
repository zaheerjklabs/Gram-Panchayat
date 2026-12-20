import React from 'react'
import { CheckCircle2, BookOpen, AlertTriangle, RotateCcw, XCircle, ShieldAlert } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function StatusBadge({ status, size = 'sm' }) {
  const { t } = useApp()
  const st = (status || '').toUpperCase()

  const config = {
    AVAILABLE: {
      label: t.statusAvailable,
      cls: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800',
      Icon: CheckCircle2,
    },
    BORROWED: {
      label: t.statusBorrowed,
      cls: 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800',
      Icon: BookOpen,
    },
    ISSUED: {
      label: t.statusIssued,
      cls: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/80 dark:text-sky-300 dark:border-sky-800',
      Icon: BookOpen,
    },
    OVERDUE: {
      label: t.statusOverdue,
      cls: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800',
      Icon: AlertTriangle,
    },
    RETURNED: {
      label: t.statusReturned,
      cls: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      Icon: RotateCcw,
    },
    LOST: {
      label: t.statusLost,
      cls: 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/90 dark:text-red-300 dark:border-red-800',
      Icon: XCircle,
    },
    DAMAGED: {
      label: t.statusDamaged,
      cls: 'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950/80 dark:text-orange-300 dark:border-orange-800',
      Icon: ShieldAlert,
    },
  }

  const c = config[st] || {
    label: st,
    cls: 'bg-stone-100 text-stone-700 border-stone-200',
    Icon: BookOpen,
  }
  const Icon = c.Icon
  const sz = size === 'lg' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${sz} ${c.cls}`}>
      <Icon className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      {c.label}
    </span>
  )
}
