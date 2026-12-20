import React from 'react'
import { BookMarked, Feather, Sparkles, Compass } from 'lucide-react'
import { assetUrl } from '../api/client'

// Curated vibrant library cloth-bound book palettes (deep, readable, high-contrast with white ink)
const BOOK_PALETTES = [
  ['#0f5132', '#198754', '#062c1b'], // Forest Emerald
  ['#1e3a8a', '#2563eb', '#0f172a'], // Royal Indigo
  ['#7c2d12', '#c2410c', '#431407'], // Terracotta Rust
  ['#581c87', '#9333ea', '#2e1065'], // Plum Violet
  ['#831843', '#db2777', '#500724'], // Rose Crimson
  ['#0c4a6e', '#0284c7', '#082f49'], // Ocean Cerulean
  ['#78350f', '#d97706', '#451a03'], // Saffron Amber
  ['#134e4a', '#0d9488', '#042f2e'], // Deep Teal
  ['#7f1d1d', '#dc2626', '#450a0a'], // Heritage Maroon
  ['#312e81', '#4f46e5', '#1e1b4b'], // Midnight Blue
  ['#365314', '#65a30d', '#1a2e05'], // Olive Leaf
  ['#4a044e', '#a21caf', '#2e0230'], // Magenta Ink
  ['#1e293b', '#475569', '#0f172a'], // Slate Charcoal
  ['#14532d', '#16a34a', '#052e16'], // Monsoon Green
  ['#713f12', '#ca8a04', '#422006'], // Ochre Gold
  ['#164e63', '#0891b2', '#083344'], // Peacock Cyan
  ['#4c1d95', '#7c3aed', '#2e1065'], // Amethyst
  ['#881337', '#e11d48', '#4c0519'], // Ruby Berry
  ['#3f6212', '#4d7c0f', '#1a2e05'], // Moss Green
  ['#155e75', '#06b6d4', '#083344'], // Lagoon Blue
  ['#9a3412', '#ea580c', '#431407'], // Burnt Sienna
  ['#6b21a8', '#a855f7', '#3b0764'], // Royal Purple
  ['#065f46', '#10b981', '#022c22'], // Jade Mint
  ['#9f1239', '#f43f5e', '#4c0519'], // Coral Rose
]

const MOTIFS = [BookMarked, Feather, Sparkles, Compass]

function hashBookKey(book) {
  const key = `${book?.book_code || ''}-${book?.id || ''}-${book?.title || ''}`
  let h = 0
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0
  }
  return h
}

export function BookCover({ book, className = 'w-full h-44' }) {
  if (book?.cover_image_url) {
    return (
      <img
        src={assetUrl(book.cover_image_url)}
        alt={book.title}
        className={`${className} object-cover rounded-xl border border-stone-200 dark:border-emerald-900/60`}
      />
    )
  }

  const hash = hashBookKey(book)
  const [c1, c2, c3] = BOOK_PALETTES[hash % BOOK_PALETTES.length]
  const Motif = MOTIFS[(hash >>> 3) % MOTIFS.length]
  const angle = [135, 145, 155, 125][hash % 4]

  return (
    <div
      className={`${className} relative rounded-xl overflow-hidden flex flex-col justify-between p-4 text-white shadow-inner select-none`}
      style={{
        background: `linear-gradient(${angle}deg, ${c2} 0%, ${c1} 52%, ${c3} 100%)`,
      }}
    >
      {/* Decorative book spine & foil frame */}
      <div className="absolute inset-y-0 left-0 w-2.5 bg-black/25 border-r border-white/15" />
      <div className="absolute inset-2 left-4 rounded-lg border border-white/15 pointer-events-none" />
      <div className="absolute -right-7 -bottom-7 w-28 h-28 rounded-full bg-white/10" />
      <div className="absolute -left-5 -top-8 w-20 h-20 rounded-full bg-white/10" />
      <div className="absolute right-4 top-4 opacity-25">
        <Motif className="w-7 h-7" />
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 pl-1">
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/30 backdrop-blur-sm">
          {book?.language || 'Book'}
        </span>
        <span className="text-[10px] font-mono opacity-85">{book?.book_code}</span>
      </div>

      <div className="relative z-10 pl-2">
        <p className="font-bold text-sm leading-snug line-clamp-2 drop-shadow-sm">{book?.title}</p>
        <div className="w-8 h-0.5 bg-white/40 rounded my-1.5" />
        <p className="text-xs opacity-90 truncate">{book?.author}</p>
      </div>
    </div>
  )
}
