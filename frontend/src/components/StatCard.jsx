import React from 'react'

export function StatCard({ label, value, icon: Icon, tone = 'emerald', subtitle }) {
  const tones = {
    emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    sky: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
    purple: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
    slate: 'bg-stone-200 text-stone-800 dark:bg-slate-800 dark:text-slate-200',
  }

  return (
    <div className="card p-5 flex items-start justify-between gap-3 hover:shadow-md transition">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-emerald-200/70">
          {label}
        </p>
        <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
          {value ?? '—'}
        </p>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        )}
      </div>
      {Icon && (
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tones[tone] || tones.emerald}`}>
          <Icon className="w-6 h-6" />
        </div>
      )}
    </div>
  )
}
