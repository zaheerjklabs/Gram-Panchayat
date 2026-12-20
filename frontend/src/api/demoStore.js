import QRCode from 'qrcode'
import seedData from './seedData.json'

const STORE_KEY = 'gpl_demo_db_v1'
const SESSION_KEY = 'gpl_demo_session'

function isoDateOffset(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function nowIso() {
  return new Date().toISOString()
}

function buildInitialDb() {
  const todayStr = isoDateOffset(0)
  const catByName = Object.fromEntries(seedData.categories.map((c) => [c.name, c]))

  const books = seedData.books.map((b) => {
    const cat = catByName[b.category_name] || seedData.categories[0]
    return {
      ...b,
      category_id: cat.id,
      category_name: cat.name,
      category_name_kn: cat.name_kn,
      category_name_ur: cat.name_ur,
      category_color: cat.color,
      cover_image_url: null,
      status: 'AVAILABLE',
      date_added: isoDateOffset(-90) + 'T09:00:00Z',
    }
  })

  const members = seedData.members.map((m) => ({
    ...m,
    password: 'Member@123',
    joined_at: isoDateOffset(-160) + 'T09:00:00Z',
  }))

  const historical = [
    [0, 0, -145, -131, -133],
    [1, 1, -138, -124, -125],
    [2, 2, -118, -104, -102],
    [3, 3, -110, -96, -98],
    [4, 4, -92, -78, -80],
    [5, 0, -85, -71, -72],
    [6, 5, -79, -65, -64],
    [1, 2, -62, -48, -50],
    [8, 3, -58, -44, -46],
    [10, 1, -48, -34, -36],
    [12, 4, -40, -26, -28],
    [18, 5, -32, -18, -20],
    [0, 3, -26, -12, -13],
    [9, 2, -20, -6, -7],
    [13, 0, -16, -2, -3],
  ]

  let txId = 1
  const transactions = []
  for (const [bIdx, mIdx, iss, due, ret] of historical) {
    transactions.push({
      id: txId,
      tx_code: `TXN-${String(txId).padStart(5, '0')}`,
      book_id: books[bIdx].id,
      member_id: members[mIdx].id,
      issue_date: isoDateOffset(iss),
      due_date: isoDateOffset(due),
      actual_return_date: isoDateOffset(ret),
      status: 'RETURNED',
      renewals_count: 0,
      notes: '',
      issued_by: 'Shankarappa Hiremath',
      returned_by: 'Shankarappa Hiremath',
    })
    txId++
  }

  const active = [
    [3, 0, -20, -6, 'OVERDUE'],
    [5, 0, -12, 2, 'ISSUED'],
    [4, 1, -5, 9, 'ISSUED'],
    [10, 3, -18, -4, 'OVERDUE'],
    [14, 2, -3, 11, 'ISSUED'],
    [17, 5, -7, 7, 'ISSUED'],
  ]

  const notifications = []
  let nId = 1
  for (const [bIdx, mIdx, iss, due, st] of active) {
    books[bIdx].status = 'BORROWED'
    const issDate = isoDateOffset(iss)
    const dueDate = isoDateOffset(due)
    transactions.push({
      id: txId,
      tx_code: `TXN-${String(txId).padStart(5, '0')}`,
      book_id: books[bIdx].id,
      member_id: members[mIdx].id,
      issue_date: issDate,
      due_date: dueDate,
      actual_return_date: null,
      status: st,
      renewals_count: 0,
      notes: '',
      issued_by: 'Shankarappa Hiremath',
      returned_by: null,
    })
    notifications.push({
      id: nId++,
      member_id: members[mIdx].id,
      type: st === 'OVERDUE' ? 'OVERDUE' : 'ISSUED',
      title: st === 'OVERDUE' ? `Overdue: ${books[bIdx].title}` : `Book Issued: ${books[bIdx].title}`,
      message:
        st === 'OVERDUE'
          ? `Your borrowed book '${books[bIdx].title}' (${books[bIdx].book_code}) was due on ${dueDate}. Please return it soon.`
          : `'${books[bIdx].title}' (${books[bIdx].book_code}) was issued on ${issDate}. Due date: ${dueDate}.`,
      is_read: st !== 'OVERDUE',
      created_at: nowIso(),
    })
    txId++
  }

  return {
    settings: {
      id: 1,
      library_name: 'Gram Panchayat Digital Library',
      village_name: 'Shanthinagar Gram Panchayat',
      district: 'Belagavi',
      state: 'Karnataka',
      default_borrow_days: 14,
      max_books_per_member: 2,
      max_renewals: 2,
      due_soon_reminder_days: 3,
    },
    categories: seedData.categories.map((c) => ({ ...c })),
    books,
    members,
    transactions,
    notifications,
    audit_logs: [
      {
        id: 1,
        admin_name: 'Shankarappa Hiremath',
        action: 'SYSTEM_SEED',
        entity_type: 'SYSTEM',
        entity_id: 'INIT',
        details: `Loaded ${books.length} books across ${seedData.categories.length} categories and ${members.length} members.`,
        created_at: `${todayStr}T09:00:00Z`,
      },
    ],
  }
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // ignore corrupted storage
  }
  const db = buildInitialDb()
  saveDb(db)
  return db
}

function saveDb(db) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db))
  } catch {
    // ignore quota errors
  }
}

function getCurrentAuth() {
  try {
    const raw = localStorage.getItem('gpl_auth')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const qrCache = new Map()
async function makeQrDataUrl(bookCode) {
  if (qrCache.has(bookCode)) return qrCache.get(bookCode)
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gram-panchayat.vercel.app'
  const payload = `${origin}/book/${bookCode}`
  try {
    const url = await QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: { dark: '#0F5132', light: '#FFFFFF' },
    })
    qrCache.set(bookCode, url)
    return url
  } catch {
    return ''
  }
}

function extractBookCode(identifier) {
  const raw = (identifier || '').trim()
  if (raw.includes('/book/')) return raw.split('/book/').pop().split('?')[0].split('#')[0].replace(/\/+$/, '').trim()
  if (raw.includes('|')) return raw.split('|').pop().trim()
  return raw
}

function daysBetween(isoA, isoB) {
  return Math.round((new Date(isoB + 'T00:00:00') - new Date(isoA + 'T00:00:00')) / 86400000)
}

function addAudit(db, action, entity_type, entity_id, details) {
  const auth = getCurrentAuth()
  db.audit_logs.unshift({
    id: (db.audit_logs[0]?.id || 0) + 1,
    admin_name: auth?.display_name || 'Shankarappa Hiremath',
    action,
    entity_type,
    entity_id: String(entity_id),
    details,
    created_at: nowIso(),
  })
}

function serializeTx(db, tx) {
  const today = isoDateOffset(0)
  const book = db.books.find((b) => b.id === tx.book_id)
  const member = db.members.find((m) => m.id === tx.member_id)
  const isActive = tx.status === 'ISSUED' || tx.status === 'OVERDUE'
  const isOverdue = isActive && tx.due_date < today
  return {
    id: tx.id,
    tx_code: tx.tx_code,
    book_id: tx.book_id,
    book_code: book?.book_code || '',
    book_title: book?.title || '',
    borrower_name: member?.full_name || '',
    issue_date: tx.issue_date,
    due_date: tx.due_date,
    actual_return_date: tx.actual_return_date,
    status: isOverdue ? 'OVERDUE' : tx.status,
    is_overdue: isOverdue,
    days_overdue: isOverdue ? daysBetween(tx.due_date, today) : 0,
  }
}

async function serializeBook(db, book, withQr = false) {
  const today = isoDateOffset(0)
  const activeTx = db.transactions.find(
    (t) => t.book_id === book.id && (t.status === 'ISSUED' || t.status === 'OVERDUE')
  )
  let current_borrower = null
  if (activeTx) {
    const member = db.members.find((m) => m.id === activeTx.member_id)
    if (member) {
      current_borrower = {
        borrower_name: member.full_name,
        issue_date: activeTx.issue_date,
        due_date: activeTx.due_date,
        status: activeTx.due_date < today ? 'OVERDUE' : 'ISSUED',
      }
    }
  }
  const cat = db.categories.find((c) => c.id === book.category_id)
  const qr_image_url = withQr ? await makeQrDataUrl(book.book_code) : null
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return {
    ...book,
    category_name: cat?.name || book.category_name,
    category_name_kn: cat?.name_kn || book.category_name_kn,
    category_name_ur: cat?.name_ur || book.category_name_ur,
    category_color: cat?.color || book.category_color || '#0F5132',
    qr_token: `${origin}/book/${book.book_code}`,
    qr_image_url,
    current_borrower,
  }
}

function makeError(message, status = 400) {
  const err = new Error(message)
  err.status = status
  return err
}

function requireAuth(role) {
  const auth = getCurrentAuth()
  if (!auth) throw makeError('Authentication required', 401)
  if (role && auth.role !== role) throw makeError(`${role} access required`, 403)
  return auth
}

function readJsonBody(options) {
  if (!options?.body) return {}
  if (typeof options.body === 'string') {
    try {
      return JSON.parse(options.body)
    } catch {
      return {}
    }
  }
  return options.body
}

export async function demoApiFetch(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const [pathname, queryString] = path.split('?')
  const params = new URLSearchParams(queryString || '')
  const body = readJsonBody(options)
  const db = loadDb()
  const today = isoDateOffset(0)

  // --- AUTH ---
  if (pathname === '/api/auth/login' && method === 'POST') {
    const id = (body.identifier || '').trim().toLowerCase()
    const pw = body.password || ''
    if ((id === 'admin' || id === 'librarian@panchayatlibrary.in') && pw === 'Admin@123') {
      const auth = {
        access_token: 'demo-admin-token',
        token_type: 'bearer',
        role: 'ADMIN',
        display_name: 'Shankarappa Hiremath',
        identifier: 'admin',
        member_code: null,
        user_id: 1,
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify(auth))
      return auth
    }
    const member = db.members.find(
      (m) =>
        m.member_code.toLowerCase() === id ||
        m.mobile === id ||
        (m.email && m.email.toLowerCase() === id)
    )
    if (member && pw === (member.password || 'Member@123')) {
      if (member.status !== 'ACTIVE') {
        throw makeError('Your membership is currently suspended.', 403)
      }
      const auth = {
        access_token: `demo-member-${member.id}`,
        token_type: 'bearer',
        role: 'MEMBER',
        display_name: member.full_name,
        identifier: member.member_code,
        member_code: member.member_code,
        user_id: 100 + member.id,
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify(auth))
      return auth
    }
    throw makeError('Invalid credentials. Demo Admin: admin / Admin@123 | Member: GPL-M-0001 / Member@123', 401)
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    if (db.members.some((m) => m.mobile === (body.mobile || '').trim())) {
      throw makeError('A library member is already registered with this mobile number.', 409)
    }
    const nextId = Math.max(0, ...db.members.map((m) => m.id)) + 1
    const code = `GPL-M-${String(nextId).padStart(4, '0')}`
    const member = {
      id: nextId,
      member_code: code,
      full_name: (body.full_name || '').trim(),
      mobile: (body.mobile || '').trim(),
      village_name: (body.village_name || '').trim(),
      address: (body.address || '').trim(),
      email: body.email || null,
      password: body.password || 'Member@123',
      status: 'ACTIVE',
      joined_at: nowIso(),
    }
    db.members.push(member)
    db.notifications.unshift({
      id: Math.max(0, ...db.notifications.map((n) => n.id)) + 1,
      member_id: member.id,
      type: 'SYSTEM',
      title: 'Welcome to Panchayat Digital Library!',
      message: `Your Library Member ID is ${code}. Show this ID when borrowing books.`,
      is_read: false,
      created_at: nowIso(),
    })
    saveDb(db)
    return {
      access_token: `demo-member-${member.id}`,
      token_type: 'bearer',
      role: 'MEMBER',
      display_name: member.full_name,
      identifier: code,
      member_code: code,
      user_id: 100 + member.id,
    }
  }

  // --- PUBLIC ---
  if (pathname === '/api/public/summary') {
    const overdueCount = db.transactions.filter(
      (t) => (t.status === 'ISSUED' || t.status === 'OVERDUE') && t.due_date < today
    ).length
    const recentlyIssued = db.transactions
      .filter((t) => t.status === 'ISSUED' || t.status === 'OVERDUE')
      .sort((a, b) => b.issue_date.localeCompare(a.issue_date) || b.id - a.id)
      .slice(0, 6)
      .map((t) => serializeTx(db, t))
    const recentlyReturned = db.transactions
      .filter((t) => t.status === 'RETURNED')
      .sort((a, b) => (b.actual_return_date || '').localeCompare(a.actual_return_date || '') || b.id - a.id)
      .slice(0, 6)
      .map((t) => serializeTx(db, t))
    return {
      library: {
        name: db.settings.library_name,
        village_name: db.settings.village_name,
        district: db.settings.district,
        state: db.settings.state,
        default_borrow_days: db.settings.default_borrow_days,
        max_books_per_member: db.settings.max_books_per_member,
      },
      stats: {
        total_books: db.books.length,
        available_books: db.books.filter((b) => b.status === 'AVAILABLE').length,
        borrowed_books: db.books.filter((b) => b.status === 'BORROWED').length,
        overdue_books: overdueCount,
        lost_damaged_books: db.books.filter((b) => b.status === 'LOST' || b.status === 'DAMAGED').length,
        total_members: db.members.filter((m) => m.status === 'ACTIVE').length,
      },
      recently_issued: recentlyIssued,
      recently_returned: recentlyReturned,
    }
  }

  if (pathname === '/api/public/categories') {
    return db.categories
      .map((c) => ({
        ...c,
        book_count: db.books.filter((b) => b.category_id === c.id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  if (pathname === '/api/public/books') {
    const q = (params.get('search') || '').trim().toLowerCase()
    const catId = params.get('category_id')
    const lang = params.get('language')
    const status = (params.get('status') || '').toUpperCase()
    let list = db.books
    if (q) {
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.isbn || '').toLowerCase().includes(q) ||
          b.book_code.toLowerCase().includes(q) ||
          b.language.toLowerCase().includes(q) ||
          (b.category_name || '').toLowerCase().includes(q)
      )
    }
    if (catId) list = list.filter((b) => String(b.category_id) === String(catId))
    if (lang && lang.toLowerCase() !== 'all') list = list.filter((b) => b.language.toLowerCase() === lang.toLowerCase())
    if (status && status !== 'ALL') {
      if (status === 'OVERDUE') {
        const overdueBookIds = new Set(
          db.transactions
            .filter((t) => (t.status === 'ISSUED' || t.status === 'OVERDUE') && t.due_date < today)
            .map((t) => t.book_id)
        )
        list = list.filter((b) => overdueBookIds.has(b.id))
      } else {
        list = list.filter((b) => b.status === status)
      }
    }
    const serialized = await Promise.all(list.map((b) => serializeBook(db, b, false)))
    return serialized
  }

  const byCodeMatch = pathname.match(/^\/api\/public\/books\/by-code\/(.+)$/)
  if (byCodeMatch) {
    const code = decodeURIComponent(byCodeMatch[1]).toLowerCase()
    const book = db.books.find((b) => b.book_code.toLowerCase() === code)
    if (!book) throw makeError(`No book found with ID '${byCodeMatch[1]}'.`, 404)
    const data = await serializeBook(db, book, true)
    data.default_borrow_days = db.settings.default_borrow_days
    data.max_books_per_member = db.settings.max_books_per_member
    data.recent_history = db.transactions
      .filter((t) => t.book_id === book.id)
      .sort((a, b) => b.id - a.id)
      .slice(0, 8)
      .map((t) => serializeTx(db, t))
    return data
  }

  const byIdMatch = pathname.match(/^\/api\/public\/books\/(\d+)$/)
  if (byIdMatch) {
    const book = db.books.find((b) => b.id === Number(byIdMatch[1]))
    if (!book) throw makeError('Book not found', 404)
    const data = await serializeBook(db, book, true)
    data.recent_history = db.transactions
      .filter((t) => t.book_id === book.id)
      .sort((a, b) => b.id - a.id)
      .slice(0, 10)
      .map((t) => serializeTx(db, t))
    return data
  }

  if (pathname === '/api/public/register') {
    const q = (params.get('search') || '').trim().toLowerCase()
    const status = (params.get('status') || '').toUpperCase()
    const dFrom = params.get('date_from')
    const dTo = params.get('date_to')
    let rows = db.transactions.map((t) => serializeTx(db, t))
    if (q) {
      rows = rows.filter(
        (r) =>
          r.book_title.toLowerCase().includes(q) ||
          r.book_code.toLowerCase().includes(q) ||
          r.borrower_name.toLowerCase().includes(q) ||
          r.tx_code.toLowerCase().includes(q)
      )
    }
    if (status && status !== 'ALL') rows = rows.filter((r) => r.status === status)
    if (dFrom) rows = rows.filter((r) => r.issue_date >= dFrom)
    if (dTo) rows = rows.filter((r) => r.issue_date <= dTo)
    return rows.sort((a, b) => b.issue_date.localeCompare(a.issue_date) || b.id - a.id)
  }

  // --- MEMBER ---
  if (pathname === '/api/member/dashboard') {
    const auth = requireAuth('MEMBER')
    const member = db.members.find((m) => m.member_code === auth.member_code)
    if (!member) throw makeError('Member not found', 404)
    const all = db.transactions
      .filter((t) => t.member_id === member.id)
      .sort((a, b) => b.issue_date.localeCompare(a.issue_date) || b.id - a.id)
      .map((t) => {
        const r = serializeTx(db, t)
        const isActive = t.status === 'ISSUED' || t.status === 'OVERDUE'
        return {
          ...r,
          days_remaining: isActive ? daysBetween(today, t.due_date) : null,
          renewals_count: t.renewals_count || 0,
        }
      })
    const active = all.filter((r) => r.status === 'ISSUED' || r.status === 'OVERDUE')
    const notifs = db.notifications
      .filter((n) => n.member_id === member.id)
      .sort((a, b) => b.id - a.id)
    return {
      member: {
        id: member.id,
        member_code: member.member_code,
        full_name: member.full_name,
        mobile: member.mobile,
        village_name: member.village_name,
        address: member.address,
        email: member.email,
        status: member.status,
        joined_at: member.joined_at,
      },
      rules: {
        max_books_per_member: db.settings.max_books_per_member,
        default_borrow_days: db.settings.default_borrow_days,
        active_count: active.length,
        overdue_count: active.filter((r) => r.is_overdue).length,
        total_borrowed_ever: all.length,
      },
      active_borrows: active,
      history: all,
      notifications: notifs,
    }
  }

  const mBorrowMatch = pathname.match(/^\/api\/member\/books\/([^/]+)\/borrow$/)
  if (mBorrowMatch && method === 'POST') {
    const auth = requireAuth('MEMBER')
    const member = db.members.find((m) => m.member_code === auth.member_code)
    const code = decodeURIComponent(mBorrowMatch[1]).toLowerCase()
    const book = db.books.find((b) => b.book_code.toLowerCase() === code)
    if (!book) throw makeError('Book not found', 404)
    if (book.status !== 'AVAILABLE') throw makeError(`This book is currently ${book.status}.`, 400)
    const activeCount = db.transactions.filter(
      (t) => t.member_id === member.id && (t.status === 'ISSUED' || t.status === 'OVERDUE')
    ).length
    if (activeCount >= db.settings.max_books_per_member) {
      throw makeError(`Limit reached (${activeCount}/${db.settings.max_books_per_member} books). Return a book first.`, 400)
    }
    const nextTxId = Math.max(0, ...db.transactions.map((t) => t.id)) + 1
    const dueDate = isoDateOffset(db.settings.default_borrow_days)
    const tx = {
      id: nextTxId,
      tx_code: `TXN-${String(nextTxId).padStart(5, '0')}`,
      book_id: book.id,
      member_id: member.id,
      issue_date: today,
      due_date: dueDate,
      actual_return_date: null,
      status: 'ISSUED',
      renewals_count: 0,
      notes: 'Borrowed via QR scan',
    }
    book.status = 'BORROWED'
    db.transactions.push(tx)
    db.notifications.unshift({
      id: Math.max(0, ...db.notifications.map((n) => n.id)) + 1,
      member_id: member.id,
      type: 'ISSUED',
      title: `Book Borrowed: ${book.title}`,
      message: `You borrowed '${book.title}' (${book.book_code}). Return by ${dueDate}.`,
      is_read: false,
      created_at: nowIso(),
    })
    saveDb(db)
    return { message: `You borrowed '${book.title}'! Please return by ${dueDate}.`, transaction: serializeTx(db, tx) }
  }

  const mReturnMatch = pathname.match(/^\/api\/member\/books\/([^/]+)\/return$/)
  if (mReturnMatch && method === 'POST') {
    const auth = requireAuth('MEMBER')
    const member = db.members.find((m) => m.member_code === auth.member_code)
    const code = decodeURIComponent(mReturnMatch[1]).toLowerCase()
    const book = db.books.find((b) => b.book_code.toLowerCase() === code)
    if (!book) throw makeError('Book not found', 404)
    const tx = db.transactions.find(
      (t) => t.book_id === book.id && (t.status === 'ISSUED' || t.status === 'OVERDUE')
    )
    if (!tx) throw makeError('This book is not currently borrowed.', 400)
    if (tx.member_id !== member.id) throw makeError('Only the borrower or librarian can return this book.', 403)
    tx.status = 'RETURNED'
    tx.actual_return_date = today
    book.status = 'AVAILABLE'
    db.notifications.unshift({
      id: Math.max(0, ...db.notifications.map((n) => n.id)) + 1,
      member_id: member.id,
      type: 'RETURNED',
      title: `Book Returned: ${book.title}`,
      message: `Thank you! '${book.title}' was returned on ${today}.`,
      is_read: false,
      created_at: nowIso(),
    })
    saveDb(db)
    return { message: `Thank you! '${book.title}' has been returned and is now Available.`, transaction: serializeTx(db, tx) }
  }

  const notifReadMatch = pathname.match(/^\/api\/member\/notifications\/(\d+)\/read$/)
  if (notifReadMatch && method === 'POST') {
    const n = db.notifications.find((x) => x.id === Number(notifReadMatch[1]))
    if (n) n.is_read = true
    saveDb(db)
    return { ok: true }
  }
  if (pathname === '/api/member/notifications/read-all' && method === 'POST') {
    const auth = requireAuth('MEMBER')
    const member = db.members.find((m) => m.member_code === auth.member_code)
    db.notifications.forEach((n) => {
      if (n.member_id === member?.id) n.is_read = true
    })
    saveDb(db)
    return { ok: true }
  }

  // --- ADMIN ---
  if (pathname === '/api/admin/overview') {
    requireAuth('ADMIN')
    const now = new Date()
    const months = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' })
      months.push({
        month: label,
        issued: db.transactions.filter((t) => (t.issue_date || '').startsWith(ym)).length,
        returned: db.transactions.filter((t) => (t.actual_return_date || '').startsWith(ym)).length,
      })
    }
    const categoryDistribution = db.categories
      .map((c) => ({
        name: c.name,
        count: db.books.filter((b) => b.category_id === c.id).length,
        color: c.color,
      }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count)

    const bookCounts = {}
    const memberCounts = {}
    db.transactions.forEach((t) => {
      bookCounts[t.book_id] = (bookCounts[t.book_id] || 0) + 1
      memberCounts[t.member_id] = (memberCounts[t.member_id] || 0) + 1
    })
    const most_borrowed_books = Object.entries(bookCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([bid, cnt]) => {
        const b = db.books.find((x) => x.id === Number(bid))
        return b ? { id: b.id, book_code: b.book_code, title: b.title, author: b.author, borrow_count: cnt } : null
      })
      .filter(Boolean)
    const most_active_members = Object.entries(memberCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([mid, cnt]) => {
        const m = db.members.find((x) => x.id === Number(mid))
        return m ? { id: m.id, member_code: m.member_code, full_name: m.full_name, village_name: m.village_name, borrow_count: cnt } : null
      })
      .filter(Boolean)

    return {
      stats: {
        total_books: db.books.length,
        available_books: db.books.filter((b) => b.status === 'AVAILABLE').length,
        borrowed_books: db.books.filter((b) => b.status === 'BORROWED').length,
        overdue_books: db.transactions.filter((t) => (t.status === 'ISSUED' || t.status === 'OVERDUE') && t.due_date < today).length,
        lost_books: db.books.filter((b) => b.status === 'LOST').length,
        damaged_books: db.books.filter((b) => b.status === 'DAMAGED').length,
        total_members: db.members.length,
        active_members: db.members.filter((m) => m.status === 'ACTIVE').length,
        total_transactions: db.transactions.length,
      },
      settings: db.settings,
      monthly_circulation: months,
      category_distribution: categoryDistribution,
      most_borrowed_books,
      most_active_members,
      recent_books: await Promise.all(db.books.slice(-5).reverse().map((b) => serializeBook(db, b, false))),
      recent_transactions: db.transactions.slice(-8).reverse().map((t) => serializeTx(db, t)),
    }
  }

  if (pathname === '/api/admin/qr/lookup') {
    requireAuth('ADMIN')
    const code = extractBookCode(params.get('code') || '').toLowerCase()
    const book = db.books.find((b) => b.book_code.toLowerCase() === code || (b.isbn || '') === code)
    if (!book) throw makeError(`No book found matching '${code}'.`, 404)
    const activeTx = db.transactions.find(
      (t) => t.book_id === book.id && (t.status === 'ISSUED' || t.status === 'OVERDUE')
    )
    let active_transaction = null
    if (activeTx) {
      const m = db.members.find((x) => x.id === activeTx.member_id)
      const isOverdue = activeTx.due_date < today
      active_transaction = {
        transaction_id: activeTx.id,
        tx_code: activeTx.tx_code,
        member_id: m?.id,
        member_code: m?.member_code,
        member_name: m?.full_name,
        mobile: m?.mobile,
        village_name: m?.village_name,
        issue_date: activeTx.issue_date,
        due_date: activeTx.due_date,
        renewals_count: activeTx.renewals_count || 0,
        max_renewals: db.settings.max_renewals,
        status: isOverdue ? 'OVERDUE' : 'ISSUED',
        is_overdue: isOverdue,
        days_overdue: isOverdue ? daysBetween(activeTx.due_date, today) : 0,
      }
    }
    return {
      book: await serializeBook(db, book, true),
      active_transaction,
      suggested_due_date: isoDateOffset(db.settings.default_borrow_days),
      default_borrow_days: db.settings.default_borrow_days,
    }
  }

  if (pathname === '/api/admin/books' && method === 'POST') {
    requireAuth('ADMIN')
    const nextId = Math.max(0, ...db.books.map((b) => b.id)) + 1
    const code = `GPL-B-${String(nextId).padStart(4, '0')}`
    const cat = db.categories.find((c) => c.id === Number(body.category_id)) || db.categories[0]
    const book = {
      id: nextId,
      book_code: code,
      title: body.title,
      author: body.author,
      publisher: body.publisher || null,
      isbn: body.isbn || null,
      category_id: cat?.id || null,
      category_name: cat?.name || '',
      category_name_kn: cat?.name_kn || '',
      category_name_ur: cat?.name_ur || '',
      category_color: cat?.color || '#0F5132',
      language: body.language || 'English',
      publication_year: body.publication_year || null,
      description: body.description || null,
      rack_location: body.rack_location || null,
      cover_image_url: body.cover_image_url || null,
      status: 'AVAILABLE',
      date_added: nowIso(),
    }
    db.books.push(book)
    addAudit(db, 'BOOK_CREATED', 'Book', code, `Added '${book.title}'`)
    saveDb(db)
    return serializeBook(db, book, true)
  }

  const adminBookMatch = pathname.match(/^\/api\/admin\/books\/(\d+)$/)
  if (adminBookMatch && method === 'PUT') {
    requireAuth('ADMIN')
    const book = db.books.find((b) => b.id === Number(adminBookMatch[1]))
    if (!book) throw makeError('Book not found', 404)
    Object.assign(book, body)
    addAudit(db, 'BOOK_UPDATED', 'Book', book.book_code, `Updated '${book.title}'`)
    saveDb(db)
    return serializeBook(db, book, true)
  }
  if (adminBookMatch && method === 'DELETE') {
    requireAuth('ADMIN')
    const idx = db.books.findIndex((b) => b.id === Number(adminBookMatch[1]))
    if (idx === -1) throw makeError('Book not found', 404)
    const [removed] = db.books.splice(idx, 1)
    addAudit(db, 'BOOK_DELETED', 'Book', removed.book_code, `Deleted '${removed.title}'`)
    saveDb(db)
    return { ok: true }
  }

  if (pathname === '/api/admin/transactions/issue' && method === 'POST') {
    requireAuth('ADMIN')
    const code = extractBookCode(body.book_identifier).toLowerCase()
    const book = db.books.find((b) => b.book_code.toLowerCase() === code)
    if (!book) throw makeError('Book not found', 404)
    if (book.status !== 'AVAILABLE') throw makeError(`Book is ${book.status}.`, 400)
    const mIdent = (body.member_identifier || '').trim().toLowerCase()
    const member = db.members.find((m) => m.member_code.toLowerCase() === mIdent || m.mobile === mIdent)
    if (!member) throw makeError('Member not found', 404)
    const activeCount = db.transactions.filter(
      (t) => t.member_id === member.id && (t.status === 'ISSUED' || t.status === 'OVERDUE')
    ).length
    if (activeCount >= db.settings.max_books_per_member) {
      throw makeError(`${member.full_name} already reached borrow limit (${db.settings.max_books_per_member}).`, 400)
    }
    const nextTxId = Math.max(0, ...db.transactions.map((t) => t.id)) + 1
    const dueDate = body.custom_due_date || isoDateOffset(db.settings.default_borrow_days)
    const tx = {
      id: nextTxId,
      tx_code: `TXN-${String(nextTxId).padStart(5, '0')}`,
      book_id: book.id,
      member_id: member.id,
      issue_date: today,
      due_date: dueDate,
      actual_return_date: null,
      status: 'ISSUED',
      renewals_count: 0,
      notes: body.notes || '',
    }
    book.status = 'BORROWED'
    db.transactions.push(tx)
    addAudit(db, 'BOOK_ISSUED', 'Transaction', tx.tx_code, `Issued ${book.book_code} to ${member.full_name}`)
    saveDb(db)
    return { message: `Successfully issued '${book.title}' to ${member.full_name}.`, transaction: serializeTx(db, tx) }
  }

  if (pathname === '/api/admin/transactions/return' && method === 'POST') {
    requireAuth('ADMIN')
    let tx
    if (body.transaction_id) {
      tx = db.transactions.find((t) => t.id === Number(body.transaction_id))
    } else if (body.book_identifier) {
      const code = extractBookCode(body.book_identifier).toLowerCase()
      const book = db.books.find((b) => b.book_code.toLowerCase() === code)
      tx = book && db.transactions.find((t) => t.book_id === book.id && (t.status === 'ISSUED' || t.status === 'OVERDUE'))
    }
    if (!tx) throw makeError('No active borrowed transaction found.', 404)
    const book = db.books.find((b) => b.id === tx.book_id)
    const cond = (body.condition_status || 'RETURNED').toUpperCase()
    tx.status = cond
    tx.actual_return_date = today
    if (book) book.status = cond === 'RETURNED' ? 'AVAILABLE' : cond
    addAudit(db, `BOOK_${cond}`, 'Transaction', tx.tx_code, `${cond}: ${book?.book_code}`)
    saveDb(db)
    return { message: `Book '${book?.title}' marked as ${cond}.`, transaction: serializeTx(db, tx) }
  }

  if (pathname === '/api/admin/transactions/renew' && method === 'POST') {
    requireAuth('ADMIN')
    const tx = db.transactions.find((t) => t.id === Number(body.transaction_id))
    if (!tx) throw makeError('Transaction not found', 404)
    const base = tx.due_date > today ? new Date(tx.due_date) : new Date(today)
    base.setDate(base.getDate() + (body.extra_days || db.settings.default_borrow_days))
    tx.due_date = base.toISOString().slice(0, 10)
    tx.status = 'ISSUED'
    tx.renewals_count = (tx.renewals_count || 0) + 1
    addAudit(db, 'BOOK_RENEWED', 'Transaction', tx.tx_code, `Renewed to ${tx.due_date}`)
    saveDb(db)
    return { message: `Renewed! New due date: ${tx.due_date}.`, transaction: serializeTx(db, tx) }
  }

  if (pathname === '/api/admin/transactions') {
    requireAuth('ADMIN')
    const q = (params.get('search') || '').trim().toLowerCase()
    const st = (params.get('status') || '').toUpperCase()
    let rows = db.transactions.map((t) => {
      const m = db.members.find((x) => x.id === t.member_id)
      return {
        ...serializeTx(db, t),
        member_id: t.member_id,
        member_code: m?.member_code || '',
        mobile: m?.mobile || '',
        renewals_count: t.renewals_count || 0,
      }
    })
    if (q) {
      rows = rows.filter(
        (r) =>
          r.book_title.toLowerCase().includes(q) ||
          r.borrower_name.toLowerCase().includes(q) ||
          r.book_code.toLowerCase().includes(q) ||
          r.member_code.toLowerCase().includes(q)
      )
    }
    if (st && st !== 'ALL') rows = rows.filter((r) => r.status === st)
    return rows.sort((a, b) => b.id - a.id)
  }

  if (pathname === '/api/admin/members' && method === 'GET') {
    requireAuth('ADMIN')
    const q = (params.get('search') || '').trim().toLowerCase()
    let list = db.members
    if (q) {
      list = list.filter(
        (m) =>
          m.full_name.toLowerCase().includes(q) ||
          m.member_code.toLowerCase().includes(q) ||
          m.mobile.includes(q) ||
          m.village_name.toLowerCase().includes(q)
      )
    }
    return list.map((m) => {
      const mTxs = db.transactions.filter((t) => t.member_id === m.id)
      const active = mTxs.filter((t) => t.status === 'ISSUED' || t.status === 'OVERDUE')
      return {
        ...m,
        active_borrows: active.length,
        total_borrows: mTxs.length,
        overdue_count: active.filter((t) => t.due_date < today).length,
      }
    })
  }

  if (pathname === '/api/admin/members' && method === 'POST') {
    requireAuth('ADMIN')
    const nextId = Math.max(0, ...db.members.map((m) => m.id)) + 1
    const code = `GPL-M-${String(nextId).padStart(4, '0')}`
    const member = {
      id: nextId,
      member_code: code,
      full_name: body.full_name,
      mobile: body.mobile,
      village_name: body.village_name,
      address: body.address,
      email: body.email || null,
      password: body.password || 'Member@123',
      status: 'ACTIVE',
      joined_at: nowIso(),
    }
    db.members.push(member)
    addAudit(db, 'MEMBER_CREATED', 'Member', code, `Registered ${member.full_name}`)
    saveDb(db)
    return { ...member, default_password_used: body.password ? null : 'Member@123' }
  }

  const mUpdateMatch = pathname.match(/^\/api\/admin\/members\/(\d+)$/)
  if (mUpdateMatch && method === 'PUT') {
    requireAuth('ADMIN')
    const m = db.members.find((x) => x.id === Number(mUpdateMatch[1]))
    if (!m) throw makeError('Member not found', 404)
    Object.assign(m, body)
    addAudit(db, 'MEMBER_UPDATED', 'Member', m.member_code, `Status: ${m.status}`)
    saveDb(db)
    return { ok: true }
  }

  if (pathname === '/api/admin/categories' && method === 'POST') {
    requireAuth('ADMIN')
    const nextId = Math.max(0, ...db.categories.map((c) => c.id)) + 1
    const cat = { id: nextId, ...body }
    db.categories.push(cat)
    saveDb(db)
    return cat
  }
  const cDelMatch = pathname.match(/^\/api\/admin\/categories\/(\d+)$/)
  if (cDelMatch && method === 'DELETE') {
    requireAuth('ADMIN')
    db.categories = db.categories.filter((c) => c.id !== Number(cDelMatch[1]))
    saveDb(db)
    return { ok: true }
  }

  if (pathname === '/api/admin/settings') {
    requireAuth('ADMIN')
    if (method === 'PUT') {
      Object.assign(db.settings, body)
      addAudit(db, 'SETTINGS_UPDATED', 'Settings', '1', 'Updated library rules')
      saveDb(db)
    }
    return db.settings
  }

  if (pathname === '/api/admin/audit-logs') {
    requireAuth('ADMIN')
    return db.audit_logs
  }

  throw makeError(`Endpoint not supported in standalone browser mode: ${pathname}`, 404)
}

export function demoExportCsv(path) {
  const db = loadDb()
  const parts = path.split('/')
  const type = parts[4] || 'register'
  let headers = []
  let rows = []
  if (type === 'books') {
    headers = ['Book ID', 'Title', 'Author', 'Category', 'Language', 'Rack', 'Status']
    rows = db.books.map((b) => [b.book_code, b.title, b.author, b.category_name, b.language, b.rack_location, b.status])
  } else if (type === 'members') {
    headers = ['Member ID', 'Name', 'Mobile', 'Village', 'Status']
    rows = db.members.map((m) => [m.member_code, m.full_name, m.mobile, m.village_name, m.status])
  } else if (type === 'overdue') {
    const today = isoDateOffset(0)
    headers = ['Txn ID', 'Book', 'Borrower', 'Issue Date', 'Due Date', 'Status']
    rows = db.transactions
      .map((t) => serializeTx(db, t))
      .filter((r) => r.is_overdue || r.due_date < today)
      .map((r) => [r.tx_code, r.book_title, r.borrower_name, r.issue_date, r.due_date, r.status])
  } else {
    headers = ['Txn ID', 'Book', 'Borrower', 'Issue Date', 'Due Date', 'Return Date', 'Status']
    rows = db.transactions.map((t) => {
      const r = serializeTx(db, t)
      return [r.tx_code, r.book_title, r.borrower_name, r.issue_date, r.due_date, r.actual_return_date || '-', r.status]
    })
  }
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  return new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
}
