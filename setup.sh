#!/usr/bin/env bash
set -e
ROOT="coffee-pos"
echo "☕ กำลังสร้างโปรเจกต์ $ROOT ..."
rm -rf "$ROOT"
mkdir -p "$ROOT"/server/src/{config,models,routes,utils}
mkdir -p "$ROOT"/client/src/{api,stores,components,views,router}
cd "$ROOT"

# ─────────────── ROOT ───────────────
cat > package.json <<'EOF'
{
  "name": "coffee-pos",
  "private": true,
  "scripts": {
    "install:all": "npm --prefix server install && npm --prefix client install",
    "seed": "npm --prefix server run seed",
    "dev": "concurrently -n SERVER,CLIENT -c blue,green \"npm --prefix server run dev\" \"npm --prefix client run dev\""
  },
  "devDependencies": { "concurrently": "^9.1.0" }
}
EOF

cat > .gitignore <<'EOF'
node_modules
dist
.env
EOF

cat > README.md <<'EOF'
# Coffee POS — Vue 3 + Tailwind + Express + MongoDB

## เริ่มใช้งาน
1. เปิด MongoDB:  docker run -d -p 27017:27017 --name mongo-coffee mongo:7
2. npm install && npm run install:all
3. npm run seed
4. npm run dev

- ลูกค้า      http://localhost:5173/
- หน้าขาย     http://localhost:5173/pos
- คิวออเดอร์  http://localhost:5173/orders
- จัดการเมนู  http://localhost:5173/admin/menu
EOF

# ─────────────── SERVER ───────────────
cat > server/package.json <<'EOF'
{
  "name": "coffee-pos-server",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "nodemon src/index.js",
    "start": "node src/index.js",
    "seed": "node src/seed.js"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.21.2",
    "mongoose": "^8.9.0",
    "socket.io": "^4.8.1"
  },
  "devDependencies": { "nodemon": "^3.1.9" }
}
EOF

cat > server/.env <<'EOF'
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/coffee_pos
CLIENT_ORIGIN=http://localhost:5173
EOF

cat > server/src/config/db.js <<'EOF'
import mongoose from 'mongoose'

export async function connectDB() {
  mongoose.set('strictQuery', true)
  await mongoose.connect(process.env.MONGODB_URI)
  console.log('✅ MongoDB connected:', mongoose.connection.name)
}
EOF

cat > server/src/models/MenuItem.js <<'EOF'
import mongoose from 'mongoose'

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['drink', 'bakery', 'other'], default: 'drink', index: true },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    variants: [{ _id: false, label: String, priceDiff: { type: Number, default: 0 } }],
    addons: [{ _id: false, label: String, price: { type: Number, default: 0 } }],
  },
  { timestamps: true }
)

export default mongoose.model('MenuItem', menuItemSchema)
EOF

cat > server/src/models/Order.js <<'EOF'
import mongoose from 'mongoose'

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    name: String,
    basePrice: Number,
    variant: { label: String, priceDiff: Number },
    addons: [{ _id: false, label: String, price: Number }],
    unitPrice: Number,
    qty: { type: Number, min: 1, default: 1 },
    lineTotal: Number,
    note: { type: String, default: '' },
  },
  { _id: false }
)

const orderSchema = new mongoose.Schema(
  {
    orderNo: { type: String, unique: true, index: true },
    channel: { type: String, enum: ['customer', 'pos'], default: 'customer' },
    customerName: { type: String, default: '' },
    tableNo: { type: String, default: '' },
    items: [orderItemSchema],
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'preparing', 'paid', 'cancelled'], default: 'pending', index: true },
    payment: {
      method: { type: String, enum: ['cash', 'promptpay', 'card', null], default: null },
      received: { type: Number, default: 0 },
      change: { type: Number, default: 0 },
      paidAt: Date,
    },
  },
  { timestamps: true }
)

export default mongoose.model('Order', orderSchema)
EOF

cat > server/src/utils/pricing.js <<'EOF'
import MenuItem from '../models/MenuItem.js'
import Order from '../models/Order.js'

export async function buildOrderItems(rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0)
    throw new Error('ต้องมีรายการสินค้าอย่างน้อย 1 รายการ')

  const ids = [...new Set(rawItems.map((i) => i.menuItemId))]
  const menus = await MenuItem.find({ _id: { $in: ids } }).lean()
  const menuMap = new Map(menus.map((m) => [String(m._id), m]))

  const items = rawItems.map((raw) => {
    const menu = menuMap.get(String(raw.menuItemId))
    if (!menu) throw new Error('ไม่พบเมนูรหัส ' + raw.menuItemId)
    if (!menu.isAvailable) throw new Error(`"${menu.name}" หมดชั่วคราว`)

    const variant = menu.variants?.find((v) => v.label === raw.variantLabel) || null
    const addons = (raw.addonLabels || [])
      .map((label) => menu.addons?.find((a) => a.label === label))
      .filter(Boolean)

    const qty = Math.max(1, parseInt(raw.qty) || 1)
    const unitPrice =
      menu.price + (variant?.priceDiff || 0) + addons.reduce((s, a) => s + (a.price || 0), 0)

    return {
      menuItem: menu._id,
      name: menu.name,
      basePrice: menu.price,
      variant: variant ? { label: variant.label, priceDiff: variant.priceDiff } : undefined,
      addons: addons.map((a) => ({ label: a.label, price: a.price })),
      unitPrice,
      qty,
      lineTotal: unitPrice * qty,
      note: (raw.note || '').slice(0, 200),
    }
  })

  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0)
  return { items, subtotal }
}

export async function generateOrderNo() {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const end = new Date(start); end.setDate(end.getDate() + 1)
  const count = await Order.countDocuments({ createdAt: { $gte: start, $lt: end } })
  const d = start
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `${ymd}-${String(count + 1).padStart(3, '0')}`
}
EOF

cat > server/src/routes/menu.routes.js <<'EOF'
import { Router } from 'express'
import MenuItem from '../models/MenuItem.js'

const router = Router()

router.get('/', async (req, res, next) => {
  try {
    const filter = {}
    if (req.query.category) filter.category = req.query.category
    if (!req.query.all) filter.isAvailable = true
    res.json(await MenuItem.find(filter).sort({ sortOrder: 1, name: 1 }).lean())
  } catch (e) { next(e) }
})

router.post('/', async (req, res, next) => {
  try { res.status(201).json(await MenuItem.create(req.body)) } catch (e) { next(e) }
})

router.put('/:id', async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
    if (!item) return res.status(404).json({ message: 'ไม่พบเมนู' })
    res.json(item)
  } catch (e) { next(e) }
})

router.patch('/:id/availability', async (req, res, next) => {
  try {
    res.json(await MenuItem.findByIdAndUpdate(req.params.id, { isAvailable: !!req.body.isAvailable }, { new: true }))
  } catch (e) { next(e) }
})

router.delete('/:id', async (req, res, next) => {
  try { await MenuItem.findByIdAndDelete(req.params.id); res.json({ ok: true }) } catch (e) { next(e) }
})

export default router
EOF

cat > server/src/routes/order.routes.js <<'EOF'
import { Router } from 'express'
import Order from '../models/Order.js'
import { buildOrderItems, generateOrderNo } from '../utils/pricing.js'

export default function orderRoutes(io) {
  const router = Router()

  router.post('/', async (req, res, next) => {
    try {
      const { items, subtotal } = await buildOrderItems(req.body.items)
      const discount = Math.max(0, Number(req.body.discount) || 0)
      const order = await Order.create({
        orderNo: await generateOrderNo(),
        channel: req.body.channel === 'pos' ? 'pos' : 'customer',
        customerName: (req.body.customerName || '').slice(0, 60),
        tableNo: (req.body.tableNo || '').slice(0, 20),
        items, subtotal, discount,
        total: Math.max(0, subtotal - discount),
        status: 'pending',
      })
      io.emit('order:new', order)
      res.status(201).json(order)
    } catch (e) { next(e) }
  })

  router.get('/report/today', async (req, res, next) => {
    try {
      const s = new Date(); s.setHours(0, 0, 0, 0)
      const [sum] = await Order.aggregate([
        { $match: { status: 'paid', 'payment.paidAt': { $gte: s } } },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      ])
      res.json({ revenue: sum?.revenue || 0, orders: sum?.orders || 0 })
    } catch (e) { next(e) }
  })

  router.get('/', async (req, res, next) => {
    try {
      const filter = {}
      if (req.query.status) filter.status = { $in: req.query.status.split(',') }
      if (req.query.today) { const s = new Date(); s.setHours(0, 0, 0, 0); filter.createdAt = { $gte: s } }
      res.json(await Order.find(filter).sort({ createdAt: -1 }).limit(200).lean())
    } catch (e) { next(e) }
  })

  router.get('/:id', async (req, res, next) => {
    try {
      const order = await Order.findById(req.params.id).lean()
      if (!order) return res.status(404).json({ message: 'ไม่พบออเดอร์' })
      res.json(order)
    } catch (e) { next(e) }
  })

  router.patch('/:id/status', async (req, res, next) => {
    try {
      const { status } = req.body
      if (!['pending', 'preparing', 'cancelled'].includes(status))
        return res.status(400).json({ message: 'สถานะไม่ถูกต้อง' })
      const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true })
      if (!order) return res.status(404).json({ message: 'ไม่พบออเดอร์' })
      io.emit('order:updated', order)
      res.json(order)
    } catch (e) { next(e) }
  })

  router.post('/:id/pay', async (req, res, next) => {
    try {
      const { method = 'cash', received = 0 } = req.body
      const order = await Order.findById(req.params.id)
      if (!order) return res.status(404).json({ message: 'ไม่พบออเดอร์' })
      if (order.status === 'paid') return res.status(400).json({ message: 'ออเดอร์นี้ชำระแล้ว' })

      const paid = method === 'cash' ? Number(received) : order.total
      if (method === 'cash' && paid < order.total)
        return res.status(400).json({ message: 'เงินที่รับมาน้อยกว่ายอดชำระ' })

      order.status = 'paid'
      order.payment = { method, received: paid, change: Math.max(0, paid - order.total), paidAt: new Date() }
      await order.save()
      io.emit('order:updated', order)
      res.json(order)
    } catch (e) { next(e) }
  })

  return router
}
EOF

cat > server/src/index.js <<'EOF'
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import http from 'http'
import { Server } from 'socket.io'
import { connectDB } from './config/db.js'
import menuRoutes from './routes/menu.routes.js'
import orderRoutes from './routes/order.routes.js'

const app = express()
const server = http.createServer(app)
const origin = process.env.CLIENT_ORIGIN?.split(',') || '*'
const io = new Server(server, { cors: { origin } })

app.use(cors({ origin }))
app.use(express.json())

app.get('/api/health', (_, res) => res.json({ ok: true, time: new Date() }))
app.use('/api/menu', menuRoutes)
app.use('/api/orders', orderRoutes(io))

app.use((req, res) => res.status(404).json({ message: 'ไม่พบ endpoint นี้' }))
app.use((err, req, res, _next) => {
  console.error(err)
  res.status(err.status || 400).json({ message: err.message || 'เกิดข้อผิดพลาด' })
})

io.on('connection', (s) => console.log('🔌 connected:', s.id))

const PORT = process.env.PORT || 5000
connectDB()
  .then(() => server.listen(PORT, () => console.log(`🚀 http://localhost:${PORT}`)))
  .catch((e) => { console.error('DB error:', e); process.exit(1) })
EOF

cat > server/src/seed.js <<'EOF'
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from './config/db.js'
import MenuItem from './models/MenuItem.js'

const hotCold = [
  { label: 'ร้อน', priceDiff: 0 },
  { label: 'เย็น', priceDiff: 5 },
  { label: 'ปั่น', priceDiff: 10 },
]
const coffeeAddons = [
  { label: 'เพิ่มช็อต', price: 10 },
  { label: 'ไซรัป', price: 5 },
  { label: 'วิปครีม', price: 15 },
]

const data = [
  { name: 'อเมริกาโน่', category: 'drink', price: 45, variants: hotCold, addons: coffeeAddons, sortOrder: 1, description: 'เข้มสะอาด กลิ่นหอม' },
  { name: 'ลาเต้', category: 'drink', price: 55, variants: hotCold, addons: coffeeAddons, sortOrder: 2 },
  { name: 'คาปูชิโน่', category: 'drink', price: 55, variants: hotCold, addons: coffeeAddons, sortOrder: 3 },
  { name: 'มอคค่า', category: 'drink', price: 60, variants: hotCold, addons: coffeeAddons, sortOrder: 4 },
  { name: 'ชาเขียวมัทฉะ', category: 'drink', price: 60, variants: hotCold, addons: [{ label: 'วิปครีม', price: 15 }], sortOrder: 5 },
  { name: 'ชาไทย', category: 'drink', price: 45, variants: hotCold, sortOrder: 6 },
  { name: 'โกโก้', category: 'drink', price: 50, variants: hotCold, addons: [{ label: 'วิปครีม', price: 15 }], sortOrder: 7 },
  { name: 'น้ำส้มคั้นสด', category: 'drink', price: 55, sortOrder: 8 },
  { name: 'ครัวซองต์เนยสด', category: 'bakery', price: 65, addons: [{ label: 'อุ่นร้อน', price: 0 }], sortOrder: 10 },
  { name: 'บราวนี่', category: 'bakery', price: 55, sortOrder: 11 },
  { name: 'ชีสเค้ก', category: 'bakery', price: 85, sortOrder: 12 },
  { name: 'คุกกี้ช็อกชิพ', category: 'bakery', price: 35, sortOrder: 13 },
  { name: 'แซนด์วิชแฮมชีส', category: 'bakery', price: 75, sortOrder: 14 },
  { name: 'แก้วเก็บความเย็น', category: 'other', price: 250, sortOrder: 20 },
  { name: 'เมล็ดกาแฟคั่ว 250g', category: 'other', price: 320, sortOrder: 21 },
]

await connectDB()
await MenuItem.deleteMany({})
await MenuItem.insertMany(data)
console.log(`✅ seeded ${data.length} menu items`)
await mongoose.disconnect()
EOF

# ─────────────── CLIENT ───────────────
cat > client/package.json <<'EOF'
{
  "name": "coffee-pos-client",
  "private": true,
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview" },
  "dependencies": {
    "axios": "^1.7.9",
    "pinia": "^2.3.0",
    "socket.io-client": "^4.8.1",
    "vue": "^3.5.13",
    "vue-router": "^4.5.0"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.0.0",
    "@vitejs/plugin-vue": "^5.2.1",
    "tailwindcss": "^4.0.0",
    "vite": "^6.0.7"
  }
}
EOF

cat > client/index.html <<'EOF'
<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <title>Coffee POS</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
EOF

cat > client/vite.config.js <<'EOF'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
})
EOF

cat > client/src/style.css <<'EOF'
@import "tailwindcss";

@theme {
  --color-brand-50: #faf6f2;
  --color-brand-100: #f0e4d8;
  --color-brand-400: #b98b5e;
  --color-brand-600: #8a5a33;
  --color-brand-700: #6f4526;
  --font-sans: "Noto Sans Thai", ui-sans-serif, system-ui, sans-serif;
}

body { @apply bg-brand-50 text-stone-800 antialiased; }
EOF

cat > client/src/main.js <<'EOF'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './style.css'

createApp(App).use(createPinia()).use(router).mount('#app')
EOF

cat > client/src/api/http.js <<'EOF'
import axios from 'axios'

const http = axios.create({ baseURL: '/api', timeout: 10000 })

http.interceptors.response.use(
  (r) => r,
  (err) => Promise.reject(new Error(err.response?.data?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'))
)

export const menuApi = {
  list: (params) => http.get('/menu', { params }).then((r) => r.data),
  create: (body) => http.post('/menu', body).then((r) => r.data),
  update: (id, body) => http.put(`/menu/${id}`, body).then((r) => r.data),
  toggle: (id, isAvailable) => http.patch(`/menu/${id}/availability`, { isAvailable }).then((r) => r.data),
  remove: (id) => http.delete(`/menu/${id}`).then((r) => r.data),
}

export const orderApi = {
  create: (body) => http.post('/orders', body).then((r) => r.data),
  list: (params) => http.get('/orders', { params }).then((r) => r.data),
  setStatus: (id, status) => http.patch(`/orders/${id}/status`, { status }).then((r) => r.data),
  pay: (id, body) => http.post(`/orders/${id}/pay`, body).then((r) => r.data),
  todayReport: () => http.get('/orders/report/today').then((r) => r.data),
}

export default http
EOF

cat > client/src/api/socket.js <<'EOF'
import { io } from 'socket.io-client'
export const socket = io('/', { autoConnect: true, transports: ['websocket', 'polling'] })
EOF

cat > client/src/stores/cart.js <<'EOF'
import { defineStore } from 'pinia'

const keyOf = (id, v, a) => `${id}|${v || '-'}|${[...a].sort().join(',')}`

export const useCartStore = defineStore('cart', {
  state: () => ({ items: [], customerName: '', tableNo: '', discount: 0 }),
  getters: {
    count: (s) => s.items.reduce((a, i) => a + i.qty, 0),
    subtotal: (s) => s.items.reduce((a, i) => a + i.unitPrice * i.qty, 0),
    total() { return Math.max(0, this.subtotal - (Number(this.discount) || 0)) },
    isEmpty: (s) => s.items.length === 0,
  },
  actions: {
    add(menu, { variantLabel = null, addonLabels = [], note = '', qty = 1 } = {}) {
      const variant = menu.variants?.find((v) => v.label === variantLabel)
      const addons = addonLabels.map((l) => menu.addons?.find((a) => a.label === l)).filter(Boolean)
      const unitPrice = menu.price + (variant?.priceDiff || 0) + addons.reduce((s, a) => s + a.price, 0)
      const key = keyOf(menu._id, variantLabel, addonLabels)
      const found = this.items.find((i) => i.key === key && i.note === note)
      if (found) found.qty += qty
      else this.items.push({ key, menuItemId: menu._id, name: menu.name, variantLabel, addonLabels, addons, unitPrice, qty, note })
    },
    inc(key) { const i = this.items.find((x) => x.key === key); if (i) i.qty++ },
    dec(key) {
      const idx = this.items.findIndex((x) => x.key === key)
      if (idx < 0) return
      this.items[idx].qty--
      if (this.items[idx].qty <= 0) this.items.splice(idx, 1)
    },
    remove(key) { this.items = this.items.filter((x) => x.key !== key) },
    clear() { this.items = []; this.customerName = ''; this.tableNo = ''; this.discount = 0 },
    toPayload(channel = 'customer') {
      return {
        channel,
        customerName: this.customerName,
        tableNo: this.tableNo,
        discount: Number(this.discount) || 0,
        items: this.items.map((i) => ({
          menuItemId: i.menuItemId, variantLabel: i.variantLabel,
          addonLabels: i.addonLabels, qty: i.qty, note: i.note,
        })),
      }
    },
  },
})
EOF

cat > client/src/router/index.js <<'EOF'
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'customer', component: () => import('../views/CustomerView.vue'), meta: { title: 'สั่งเครื่องดื่ม' } },
  { path: '/pos', name: 'pos', component: () => import('../views/PosView.vue'), meta: { title: 'หน้าขาย' } },
  { path: '/orders', name: 'orders', component: () => import('../views/OrderQueueView.vue'), meta: { title: 'คิวออเดอร์' } },
  { path: '/admin/menu', name: 'menu-admin', component: () => import('../views/MenuAdminView.vue'), meta: { title: 'จัดการเมนู' } },
]

const router = createRouter({ history: createWebHistory(), routes })
router.afterEach((to) => { document.title = `${to.meta.title || ''} · Coffee POS` })
export default router
EOF

cat > client/src/App.vue <<'EOF'
<script setup>
import { RouterLink, RouterView, useRoute } from 'vue-router'
const route = useRoute()
const links = [
  { to: '/', label: '☕ สั่งเครื่องดื่ม' },
  { to: '/pos', label: '💳 หน้าขาย' },
  { to: '/orders', label: '📋 คิวออเดอร์' },
  { to: '/admin/menu', label: '⚙️ จัดการเมนู' },
]
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <header class="sticky top-0 z-30 bg-brand-700 text-white shadow-md">
      <div class="mx-auto max-w-7xl px-4 h-14 flex items-center gap-1 overflow-x-auto">
        <span class="font-bold text-lg mr-4 whitespace-nowrap">Bean &amp; Brew</span>
        <RouterLink v-for="l in links" :key="l.to" :to="l.to"
          class="px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition"
          :class="route.path === l.to ? 'bg-white/20 font-semibold' : 'hover:bg-white/10'">
          {{ l.label }}
        </RouterLink>
      </div>
    </header>
    <main class="flex-1"><RouterView /></main>
  </div>
</template>
EOF

cat > client/src/components/MenuCard.vue <<'EOF'
<script setup>
defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['select'])
const baht = (n) => `฿${Number(n).toLocaleString('th-TH')}`
</script>

<template>
  <button :disabled="!item.isAvailable" @click="emit('select', item)"
    class="group text-left bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm
           hover:shadow-lg hover:-translate-y-0.5 transition disabled:opacity-45
           disabled:cursor-not-allowed disabled:hover:translate-y-0">
    <div class="aspect-4/3 bg-brand-100 flex items-center justify-center overflow-hidden">
      <img v-if="item.image" :src="item.image" :alt="item.name" class="w-full h-full object-cover group-hover:scale-105 transition" />
      <span v-else class="text-4xl">{{ item.category === 'bakery' ? '🥐' : item.category === 'other' ? '🛍️' : '☕' }}</span>
    </div>
    <div class="p-3">
      <div class="flex items-start justify-between gap-2">
        <h3 class="font-semibold leading-snug">{{ item.name }}</h3>
        <span class="text-brand-600 font-bold whitespace-nowrap">{{ baht(item.price) }}</span>
      </div>
      <p v-if="item.description" class="text-xs text-stone-500 mt-1 line-clamp-2">{{ item.description }}</p>
      <p v-if="!item.isAvailable" class="text-xs text-red-500 mt-1 font-medium">หมดชั่วคราว</p>
    </div>
  </button>
</template>
EOF

cat > client/src/components/ItemOptionModal.vue <<'EOF'
<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({ item: Object })
const emit = defineEmits(['close', 'confirm'])

const variantLabel = ref(null)
const addonLabels = ref([])
const note = ref('')
const qty = ref(1)

watch(() => props.item, (v) => {
  variantLabel.value = v?.variants?.[0]?.label || null
  addonLabels.value = []; note.value = ''; qty.value = 1
}, { immediate: true })

const unitPrice = computed(() => {
  if (!props.item) return 0
  const vd = props.item.variants?.find((v) => v.label === variantLabel.value)?.priceDiff || 0
  const ad = addonLabels.value.reduce((s, l) => s + (props.item.addons?.find((a) => a.label === l)?.price || 0), 0)
  return props.item.price + vd + ad
})

const toggleAddon = (label) => {
  const i = addonLabels.value.indexOf(label)
  i >= 0 ? addonLabels.value.splice(i, 1) : addonLabels.value.push(label)
}

const confirm = () => emit('confirm', {
  variantLabel: variantLabel.value,
  addonLabels: [...addonLabels.value],
  note: note.value.trim(),
  qty: qty.value,
})
</script>

<template>
  <Teleport to="body">
    <div v-if="item" class="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div class="absolute inset-0 bg-black/50" @click="emit('close')" />
      <div class="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] overflow-y-auto">
        <div class="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 class="text-xl font-bold">{{ item.name }}</h2>
            <p class="text-sm text-stone-500">ราคาเริ่มต้น ฿{{ item.price }}</p>
          </div>
          <button class="text-stone-400 hover:text-stone-700 text-2xl leading-none" @click="emit('close')">×</button>
        </div>

        <div v-if="item.variants?.length" class="mb-4">
          <p class="text-sm font-semibold mb-2">ตัวเลือก</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="v in item.variants" :key="v.label" @click="variantLabel = v.label"
              class="px-3 py-2 rounded-xl border text-sm transition"
              :class="variantLabel === v.label ? 'bg-brand-600 text-white border-brand-600' : 'border-stone-300 hover:border-brand-400'">
              {{ v.label }}<span v-if="v.priceDiff"> +{{ v.priceDiff }}</span>
            </button>
          </div>
        </div>

        <div v-if="item.addons?.length" class="mb-4">
          <p class="text-sm font-semibold mb-2">เพิ่มเติม</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="a in item.addons" :key="a.label" @click="toggleAddon(a.label)"
              class="px-3 py-2 rounded-xl border text-sm transition"
              :class="addonLabels.includes(a.label) ? 'bg-brand-600 text-white border-brand-600' : 'border-stone-300 hover:border-brand-400'">
              {{ a.label }}<span v-if="a.price"> +{{ a.price }}</span>
            </button>
          </div>
        </div>

        <div class="mb-4">
          <p class="text-sm font-semibold mb-2">หมายเหตุถึงบาริสต้า</p>
          <input v-model="note" maxlength="200" placeholder="เช่น หวานน้อย, ไม่ใส่น้ำแข็ง"
            class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
        </div>

        <div class="flex items-center justify-between mb-5">
          <span class="text-sm font-semibold">จำนวน</span>
          <div class="flex items-center gap-3">
            <button class="w-9 h-9 rounded-full bg-stone-100 text-lg font-bold" @click="qty > 1 && qty--">−</button>
            <span class="w-8 text-center font-semibold">{{ qty }}</span>
            <button class="w-9 h-9 rounded-full bg-stone-100 text-lg font-bold" @click="qty++">+</button>
          </div>
        </div>

        <button @click="confirm" class="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-2xl transition">
          เพิ่มลงตะกร้า · ฿{{ (unitPrice * qty).toLocaleString('th-TH') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>
EOF

cat > client/src/components/CartPanel.vue <<'EOF'
<script setup>
import { useCartStore } from '../stores/cart'
const cart = useCartStore()
defineProps({ showDiscount: Boolean, submitLabel: { type: String, default: 'ส่งออเดอร์' }, loading: Boolean })
const emit = defineEmits(['submit'])
</script>

<template>
  <aside class="bg-white rounded-2xl border border-stone-200 shadow-sm flex flex-col max-h-[calc(100vh-6rem)]">
    <div class="p-4 border-b border-stone-100">
      <h2 class="font-bold text-lg">🧾 รายการที่เลือก <span class="text-stone-400 text-sm">({{ cart.count }})</span></h2>
    </div>

    <div class="flex-1 overflow-y-auto p-4 space-y-3">
      <p v-if="cart.isEmpty" class="text-center text-stone-400 py-10 text-sm">ยังไม่มีรายการ<br />แตะเมนูเพื่อเลือก</p>
      <div v-for="i in cart.items" :key="i.key" class="flex gap-3 border-b border-stone-100 pb-3 last:border-0">
        <div class="flex-1 min-w-0">
          <p class="font-medium text-sm">{{ i.name }}</p>
          <p class="text-xs text-stone-500">
            <span v-if="i.variantLabel">{{ i.variantLabel }}</span>
            <span v-if="i.addonLabels.length"> · {{ i.addonLabels.join(', ') }}</span>
          </p>
          <p v-if="i.note" class="text-xs text-amber-600 italic">“{{ i.note }}”</p>
          <div class="flex items-center gap-2 mt-1.5">
            <button class="w-6 h-6 rounded-md bg-stone-100 text-sm font-bold" @click="cart.dec(i.key)">−</button>
            <span class="text-sm w-5 text-center">{{ i.qty }}</span>
            <button class="w-6 h-6 rounded-md bg-stone-100 text-sm font-bold" @click="cart.inc(i.key)">+</button>
            <button class="text-xs text-red-400 hover:text-red-600 ml-1" @click="cart.remove(i.key)">ลบ</button>
          </div>
        </div>
        <span class="font-semibold text-sm whitespace-nowrap">฿{{ (i.unitPrice * i.qty).toLocaleString('th-TH') }}</span>
      </div>
    </div>

    <div class="p-4 border-t border-stone-100 space-y-3">
      <input v-model="cart.customerName" placeholder="ชื่อผู้สั่ง (ไว้เรียกรับเครื่องดื่ม)"
        class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
      <div v-if="showDiscount" class="flex items-center justify-between text-sm">
        <label class="text-stone-600">ส่วนลด (บาท)</label>
        <input v-model.number="cart.discount" type="number" min="0" class="w-24 rounded-lg border border-stone-300 px-2 py-1 text-right" />
      </div>
      <div class="flex items-center justify-between text-sm text-stone-500">
        <span>ยอดรวม</span><span>฿{{ cart.subtotal.toLocaleString('th-TH') }}</span>
      </div>
      <div class="flex items-center justify-between text-xl font-bold">
        <span>ยอดสุทธิ</span><span class="text-brand-700">฿{{ cart.total.toLocaleString('th-TH') }}</span>
      </div>
      <button :disabled="cart.isEmpty || loading" @click="emit('submit')"
        class="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-stone-300 text-white font-semibold py-3 rounded-2xl transition">
        {{ loading ? 'กำลังดำเนินการ…' : submitLabel }}
      </button>
    </div>
  </aside>
</template>
EOF

cat > client/src/components/PaymentModal.vue <<'EOF'
<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({ order: Object, loading: Boolean })
const emit = defineEmits(['close', 'pay'])

const method = ref('cash')
const received = ref(0)

watch(() => props.order, (o) => { method.value = 'cash'; received.value = o?.total || 0 })

const change = computed(() => Math.max(0, (Number(received.value) || 0) - (props.order?.total || 0)))
const canPay = computed(() => method.value !== 'cash' || Number(received.value) >= (props.order?.total || 0))
const quickCash = computed(() => {
  const t = props.order?.total || 0
  const set = new Set([t, Math.ceil(t / 50) * 50, Math.ceil(t / 100) * 100, 500, 1000])
  return [...set].filter((v) => v >= t).sort((a, b) => a - b).slice(0, 5)
})
const methods = [
  { v: 'cash', t: '💵 เงินสด' },
  { v: 'promptpay', t: '📱 พร้อมเพย์' },
  { v: 'card', t: '💳 บัตร' },
]
</script>

<template>
  <Teleport to="body">
    <div v-if="order" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/50" @click="emit('close')" />
      <div class="relative bg-white w-full max-w-sm rounded-3xl p-6">
        <h2 class="text-xl font-bold mb-1">รับชำระเงิน</h2>
        <p class="text-sm text-stone-500 mb-4">ออเดอร์ #{{ order.orderNo }}</p>

        <div class="bg-brand-50 rounded-2xl p-4 text-center mb-5">
          <p class="text-sm text-stone-500">ยอดที่ต้องชำระ</p>
          <p class="text-4xl font-bold text-brand-700">฿{{ order.total.toLocaleString('th-TH') }}</p>
        </div>

        <div class="grid grid-cols-3 gap-2 mb-4">
          <button v-for="m in methods" :key="m.v" @click="method = m.v"
            class="py-2.5 rounded-xl border text-sm transition"
            :class="method === m.v ? 'bg-brand-600 text-white border-brand-600' : 'border-stone-300'">
            {{ m.t }}
          </button>
        </div>

        <div v-if="method === 'cash'" class="mb-5">
          <label class="text-sm font-semibold">รับเงินมา</label>
          <input v-model.number="received" type="number"
            class="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2.5 text-right text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-brand-400" />
          <div class="flex flex-wrap gap-2 mt-2">
            <button v-for="c in quickCash" :key="c" @click="received = c" class="px-3 py-1.5 text-xs rounded-lg bg-stone-100 hover:bg-stone-200">฿{{ c }}</button>
          </div>
          <div class="flex justify-between mt-3 text-lg">
            <span class="font-semibold">เงินทอน</span>
            <span class="font-bold text-emerald-600">฿{{ change.toLocaleString('th-TH') }}</span>
          </div>
        </div>

        <div v-else-if="method === 'promptpay'" class="mb-5 text-center text-sm text-stone-500">
          ให้ลูกค้าสแกน QR พร้อมเพย์ของร้าน แล้วกดยืนยันเมื่อได้รับเงิน
        </div>

        <div class="flex gap-2">
          <button class="flex-1 py-3 rounded-2xl border border-stone-300 font-medium" @click="emit('close')">ยกเลิก</button>
          <button :disabled="!canPay || loading"
            @click="emit('pay', { method, received: method === 'cash' ? received : order.total })"
            class="flex-[2] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 text-white font-semibold transition">
            {{ loading ? 'กำลังบันทึก…' : 'ยืนยันการชำระเงิน' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
EOF

cat > client/src/views/CustomerView.vue <<'EOF'
<script setup>
import { ref, computed, onMounted } from 'vue'
import { menuApi, orderApi } from '../api/http'
import { useCartStore } from '../stores/cart'
import MenuCard from '../components/MenuCard.vue'
import ItemOptionModal from '../components/ItemOptionModal.vue'
import CartPanel from '../components/CartPanel.vue'

const cart = useCartStore()
const menus = ref([])
const activeCat = ref('all')
const selected = ref(null)
const loading = ref(false)
const submitted = ref(null)
const error = ref('')
const mobileCartOpen = ref(false)

const cats = [
  { v: 'all', t: 'ทั้งหมด' }, { v: 'drink', t: '☕ เครื่องดื่ม' },
  { v: 'bakery', t: '🥐 เบเกอรี่' }, { v: 'other', t: '🛍️ อื่นๆ' },
]

const filtered = computed(() =>
  activeCat.value === 'all' ? menus.value : menus.value.filter((m) => m.category === activeCat.value)
)

onMounted(async () => {
  try { menus.value = await menuApi.list() } catch (e) { error.value = e.message }
})

const onConfirm = (opts) => { cart.add(selected.value, opts); selected.value = null }

const submit = async () => {
  loading.value = true; error.value = ''
  try {
    submitted.value = await orderApi.create(cart.toPayload('customer'))
    cart.clear(); mobileCartOpen.value = false
  } catch (e) { error.value = e.message } finally { loading.value = false }
}
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6 pb-24 lg:pb-6">
    <div v-if="submitted" class="max-w-md mx-auto bg-white rounded-3xl p-8 text-center shadow-sm">
      <div class="text-6xl mb-3">✅</div>
      <h2 class="text-2xl font-bold">ส่งรายการให้ผู้ขายแล้ว</h2>
      <p class="text-stone-500 mt-1">กรุณาแจ้งหมายเลขนี้ที่เคาน์เตอร์เพื่อชำระเงิน</p>
      <p class="text-4xl font-bold text-brand-700 my-5">#{{ submitted.orderNo }}</p>
      <ul class="text-left text-sm space-y-1.5 border-y border-stone-100 py-4">
        <li v-for="(i, idx) in submitted.items" :key="idx" class="flex justify-between gap-3">
          <span>{{ i.qty }}× {{ i.name }}
            <span class="text-stone-400">{{ i.variant?.label }}{{ i.addons.length ? ' +' + i.addons.map(a => a.label).join(',') : '' }}</span>
          </span>
          <span>฿{{ i.lineTotal }}</span>
        </li>
      </ul>
      <p class="flex justify-between font-bold text-lg mt-4">
        <span>ยอดสุทธิ</span><span>฿{{ submitted.total.toLocaleString('th-TH') }}</span>
      </p>
      <button class="mt-6 w-full py-3 rounded-2xl bg-brand-600 text-white font-semibold" @click="submitted = null">สั่งเพิ่ม</button>
    </div>

    <div v-else class="grid lg:grid-cols-[1fr_360px] gap-6">
      <div>
        <h1 class="text-2xl font-bold mb-1">เลือกเมนูของคุณ</h1>
        <p class="text-stone-500 text-sm mb-4">เลือกเสร็จแล้วกดส่งรายการ แล้วไปชำระเงินที่เคาน์เตอร์</p>
        <div class="flex gap-2 mb-5 overflow-x-auto pb-1">
          <button v-for="c in cats" :key="c.v" @click="activeCat = c.v"
            class="px-4 py-2 rounded-full text-sm whitespace-nowrap border transition"
            :class="activeCat === c.v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-stone-200'">
            {{ c.t }}
          </button>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <MenuCard v-for="m in filtered" :key="m._id" :item="m" @select="selected = $event" />
        </div>
      </div>

      <div class="hidden lg:block sticky top-20 self-start w-full">
        <CartPanel submit-label="ส่งรายการให้ผู้ขาย" :loading="loading" @submit="submit" />
        <p v-if="error" class="text-red-500 text-sm mt-2">{{ error }}</p>
      </div>
    </div>

    <div v-if="!submitted && cart.count" class="lg:hidden fixed bottom-0 inset-x-0 z-40 p-3 bg-white border-t">
      <button class="w-full bg-brand-600 text-white py-3 rounded-2xl font-semibold flex justify-between px-5" @click="mobileCartOpen = true">
        <span>ตะกร้า {{ cart.count }} รายการ</span><span>฿{{ cart.total.toLocaleString('th-TH') }}</span>
      </button>
    </div>

    <Teleport to="body">
      <div v-if="mobileCartOpen" class="lg:hidden fixed inset-0 z-50 flex items-end">
        <div class="absolute inset-0 bg-black/50" @click="mobileCartOpen = false" />
        <div class="relative w-full p-3">
          <CartPanel submit-label="ส่งรายการให้ผู้ขาย" :loading="loading" @submit="submit" />
        </div>
      </div>
    </Teleport>

    <ItemOptionModal :item="selected" @close="selected = null" @confirm="onConfirm" />
  </div>
</template>
EOF

cat > client/src/views/PosView.vue <<'EOF'
<script setup>
import { ref, computed, onMounted } from 'vue'
import { menuApi, orderApi } from '../api/http'
import { useCartStore } from '../stores/cart'
import MenuCard from '../components/MenuCard.vue'
import ItemOptionModal from '../components/ItemOptionModal.vue'
import CartPanel from '../components/CartPanel.vue'
import PaymentModal from '../components/PaymentModal.vue'

const cart = useCartStore()
const menus = ref([])
const activeCat = ref('all')
const search = ref('')
const selected = ref(null)
const payingOrder = ref(null)
const loading = ref(false)
const receipt = ref(null)
const report = ref({ revenue: 0, orders: 0 })

const cats = [
  { v: 'all', t: 'ทั้งหมด' }, { v: 'drink', t: 'เครื่องดื่ม' },
  { v: 'bakery', t: 'เบเกอรี่' }, { v: 'other', t: 'อื่นๆ' },
]

const filtered = computed(() =>
  menus.value.filter((m) =>
    (activeCat.value === 'all' || m.category === activeCat.value) &&
    m.name.toLowerCase().includes(search.value.toLowerCase()))
)

const load = async () => {
  menus.value = await menuApi.list()
  report.value = await orderApi.todayReport()
}
onMounted(load)

const checkout = async () => {
  loading.value = true
  try { payingOrder.value = await orderApi.create(cart.toPayload('pos')) }
  catch (e) { alert(e.message) } finally { loading.value = false }
}

const pay = async ({ method, received }) => {
  loading.value = true
  try {
    receipt.value = await orderApi.pay(payingOrder.value._id, { method, received })
    payingOrder.value = null
    cart.clear()
    report.value = await orderApi.todayReport()
  } catch (e) { alert(e.message) } finally { loading.value = false }
}

const doPrint = () => window.print()
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h1 class="text-2xl font-bold">💳 หน้าขาย</h1>
      <div class="flex gap-3 text-sm">
        <div class="bg-white px-4 py-2 rounded-xl border border-stone-200">
          ยอดขายวันนี้ <span class="font-bold text-brand-700">฿{{ report.revenue.toLocaleString('th-TH') }}</span>
        </div>
        <div class="bg-white px-4 py-2 rounded-xl border border-stone-200">
          บิล <span class="font-bold">{{ report.orders }}</span>
        </div>
      </div>
    </div>

    <div class="grid lg:grid-cols-[1fr_360px] gap-6">
      <div>
        <div class="flex flex-wrap gap-2 mb-4">
          <input v-model="search" placeholder="🔍 ค้นหาเมนู…"
            class="flex-1 min-w-40 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
          <button v-for="c in cats" :key="c.v" @click="activeCat = c.v"
            class="px-4 py-2 rounded-xl text-sm border transition"
            :class="activeCat === c.v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-stone-200'">
            {{ c.t }}
          </button>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <MenuCard v-for="m in filtered" :key="m._id" :item="m" @select="selected = $event" />
        </div>
      </div>

      <div class="sticky top-20 self-start">
        <CartPanel show-discount submit-label="ไปหน้าชำระเงิน" :loading="loading" @submit="checkout" />
      </div>
    </div>

    <ItemOptionModal :item="selected" @close="selected = null" @confirm="(o) => { cart.add(selected, o); selected = null }" />
    <PaymentModal :order="payingOrder" :loading="loading" @close="payingOrder = null" @pay="pay" />

    <Teleport to="body">
      <div v-if="receipt" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/50" @click="receipt = null" />
        <div class="relative bg-white w-full max-w-xs rounded-2xl p-6 font-mono text-sm">
          <p class="text-center font-bold text-base">Bean &amp; Brew</p>
          <p class="text-center text-xs text-stone-500 mb-3">
            #{{ receipt.orderNo }} · {{ new Date(receipt.payment.paidAt).toLocaleString('th-TH') }}
          </p>
          <div class="border-y border-dashed py-2 space-y-1">
            <div v-for="(i, idx) in receipt.items" :key="idx" class="flex justify-between gap-2">
              <span>{{ i.qty }}× {{ i.name }}</span><span>{{ i.lineTotal }}</span>
            </div>
          </div>
          <div class="py-2 space-y-1">
            <div class="flex justify-between"><span>รวม</span><span>{{ receipt.subtotal }}</span></div>
            <div v-if="receipt.discount" class="flex justify-between"><span>ส่วนลด</span><span>-{{ receipt.discount }}</span></div>
            <div class="flex justify-between font-bold text-base"><span>สุทธิ</span><span>{{ receipt.total }}</span></div>
            <div class="flex justify-between"><span>รับ ({{ receipt.payment.method }})</span><span>{{ receipt.payment.received }}</span></div>
            <div class="flex justify-between"><span>ทอน</span><span>{{ receipt.payment.change }}</span></div>
          </div>
          <p class="text-center text-xs mt-2">ขอบคุณที่ใช้บริการ 🙏</p>
          <div class="flex gap-2 mt-4">
            <button class="flex-1 py-2 rounded-xl border" @click="doPrint">พิมพ์</button>
            <button class="flex-1 py-2 rounded-xl bg-brand-600 text-white" @click="receipt = null">ปิด</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
EOF

cat > client/src/views/OrderQueueView.vue <<'EOF'
<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { orderApi } from '../api/http'
import { socket } from '../api/socket'
import PaymentModal from '../components/PaymentModal.vue'

const orders = ref([])
const payingOrder = ref(null)
const loading = ref(false)
const filter = ref('pending,preparing')

const load = async () => { orders.value = await orderApi.list({ status: filter.value, today: 1 }) }

const upsert = (o) => {
  const idx = orders.value.findIndex((x) => x._id === o._id)
  if (idx >= 0) orders.value[idx] = o
  else orders.value.unshift(o)
  if (!filter.value.split(',').includes(o.status))
    orders.value = orders.value.filter((x) => x._id !== o._id)
}

onMounted(() => {
  load()
  socket.on('order:new', upsert)
  socket.on('order:updated', upsert)
})
onUnmounted(() => { socket.off('order:new', upsert); socket.off('order:updated', upsert) })

const setStatus = async (o, status) => { await orderApi.setStatus(o._id, status) }

const pay = async ({ method, received }) => {
  loading.value = true
  try { await orderApi.pay(payingOrder.value._id, { method, received }); payingOrder.value = null }
  catch (e) { alert(e.message) } finally { loading.value = false }
}

const badge = {
  pending: 'bg-amber-100 text-amber-700',
  preparing: 'bg-blue-100 text-blue-700',
  paid: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-stone-200 text-stone-500',
}
const label = { pending: 'รอชำระ', preparing: 'กำลังทำ', paid: 'ชำระแล้ว', cancelled: 'ยกเลิก' }
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
      <h1 class="text-2xl font-bold">📋 คิวออเดอร์วันนี้</h1>
      <select v-model="filter" @change="load" class="rounded-xl border border-stone-300 px-3 py-2 text-sm">
        <option value="pending,preparing">ที่ต้องดำเนินการ</option>
        <option value="paid">ชำระแล้ว</option>
        <option value="pending,preparing,paid,cancelled">ทั้งหมด</option>
      </select>
    </div>

    <p v-if="!orders.length" class="text-center text-stone-400 py-20">ยังไม่มีออเดอร์ 🍃</p>

    <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
      <div v-for="o in orders" :key="o._id" class="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
        <div class="flex items-start justify-between mb-2">
          <div>
            <p class="font-bold text-lg">#{{ o.orderNo }}</p>
            <p class="text-xs text-stone-500">
              {{ o.customerName || 'ไม่ระบุชื่อ' }} ·
              {{ o.channel === 'pos' ? 'หน้าร้าน' : 'ลูกค้าสั่งเอง' }} ·
              {{ new Date(o.createdAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) }}
            </p>
          </div>
          <span class="text-xs px-2 py-1 rounded-full font-medium" :class="badge[o.status]">{{ label[o.status] }}</span>
        </div>

        <ul class="text-sm space-y-1 border-y border-stone-100 py-2 mb-3">
          <li v-for="(i, idx) in o.items" :key="idx">
            <div class="flex justify-between gap-2">
              <span><b>{{ i.qty }}×</b> {{ i.name }}</span>
              <span class="text-stone-500">฿{{ i.lineTotal }}</span>
            </div>
            <p class="text-xs text-stone-400 pl-5">
              {{ i.variant?.label }}{{ i.addons.length ? ' · ' + i.addons.map(a => a.label).join(', ') : '' }}
            </p>
            <p v-if="i.note" class="text-xs text-amber-600 pl-5 italic">“{{ i.note }}”</p>
          </li>
        </ul>

        <div class="flex items-center justify-between mb-3">
          <span class="text-sm text-stone-500">ยอดสุทธิ</span>
          <span class="text-xl font-bold text-brand-700">฿{{ o.total.toLocaleString('th-TH') }}</span>
        </div>

        <div v-if="o.status !== 'paid' && o.status !== 'cancelled'" class="flex gap-2">
          <button v-if="o.status === 'pending'" class="flex-1 py-2 rounded-xl border border-stone-300 text-sm" @click="setStatus(o, 'preparing')">เริ่มทำ</button>
          <button class="flex-1 py-2 rounded-xl border border-red-200 text-red-500 text-sm" @click="setStatus(o, 'cancelled')">ยกเลิก</button>
          <button class="flex-[2] py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold" @click="payingOrder = o">รับชำระเงิน</button>
        </div>
        <p v-else-if="o.status === 'paid'" class="text-xs text-stone-400 text-center">
          ชำระด้วย {{ o.payment.method }} · ทอน ฿{{ o.payment.change }}
        </p>
      </div>
    </div>

    <PaymentModal :order="payingOrder" :loading="loading" @close="payingOrder = null" @pay="pay" />
  </div>
</template>
EOF

cat > client/src/views/MenuAdminView.vue <<'EOF'
<script setup>
import { ref, onMounted, reactive } from 'vue'
import { menuApi } from '../api/http'

const items = ref([])
const form = reactive({ _id: null, name: '', category: 'drink', price: 0, description: '', image: '' })

const load = async () => { items.value = await menuApi.list({ all: 1 }) }
onMounted(load)

const reset = () => Object.assign(form, { _id: null, name: '', category: 'drink', price: 0, description: '', image: '' })

const save = async () => {
  if (!form.name || form.price < 0) return alert('กรอกชื่อและราคาให้ถูกต้อง')
  form._id ? await menuApi.update(form._id, form) : await menuApi.create(form)
  reset(); load()
}
const edit = (i) => Object.assign(form, { _id: i._id, name: i.name, category: i.category, price: i.price, description: i.description, image: i.image })
const toggle = async (i) => { await menuApi.toggle(i._id, !i.isAvailable); load() }
const remove = async (i) => { if (confirm(`ลบ "${i.name}" ?`)) { await menuApi.remove(i._id); load() } }
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-6">
    <h1 class="text-2xl font-bold mb-5">⚙️ จัดการเมนู</h1>

    <div class="bg-white rounded-2xl border border-stone-200 p-4 mb-6 grid sm:grid-cols-2 gap-3">
      <input v-model="form.name" placeholder="ชื่อเมนู" class="rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <select v-model="form.category" class="rounded-xl border border-stone-300 px-3 py-2 text-sm">
        <option value="drink">เครื่องดื่ม</option>
        <option value="bakery">เบเกอรี่</option>
        <option value="other">อื่นๆ</option>
      </select>
      <input v-model.number="form.price" type="number" placeholder="ราคา" class="rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <input v-model="form.image" placeholder="URL รูปภาพ (ไม่บังคับ)" class="rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <input v-model="form.description" placeholder="คำอธิบาย" class="sm:col-span-2 rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <div class="sm:col-span-2 flex gap-2">
        <button class="flex-1 py-2.5 rounded-xl bg-brand-600 text-white font-semibold" @click="save">
          {{ form._id ? 'บันทึกการแก้ไข' : 'เพิ่มเมนูใหม่' }}
        </button>
        <button v-if="form._id" class="px-4 rounded-xl border" @click="reset">ยกเลิก</button>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-stone-200 divide-y">
      <div v-for="i in items" :key="i._id" class="flex items-center gap-3 p-3">
        <div class="flex-1">
          <p class="font-medium">{{ i.name }} <span class="text-xs text-stone-400">({{ i.category }})</span></p>
          <p class="text-sm text-stone-500">฿{{ i.price }}</p>
        </div>
        <button class="text-xs px-3 py-1.5 rounded-lg" :class="i.isAvailable ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-200 text-stone-500'" @click="toggle(i)">
          {{ i.isAvailable ? 'พร้อมขาย' : 'หมด' }}
        </button>
        <button class="text-xs px-3 py-1.5 rounded-lg bg-stone-100" @click="edit(i)">แก้ไข</button>
        <button class="text-xs px-3 py-1.5 rounded-lg text-red-500" @click="remove(i)">ลบ</button>
      </div>
    </div>
  </div>
</template>
EOF

echo ""
echo "✅ สร้างไฟล์เสร็จแล้ว! กำลังติดตั้ง dependencies..."
npm install
npm run install:all

cat <<'MSG'

🎉 เสร็จเรียบร้อย!

ขั้นตอนต่อไป:
  1) เปิด MongoDB  →  docker run -d -p 27017:27017 --name mongo-coffee mongo:7
  2) cd coffee-pos && npm run seed
  3) npm run dev

เปิดเบราว์เซอร์:
  ลูกค้า       http://localhost:5173/
  หน้าขาย      http://localhost:5173/pos
  คิวออเดอร์   http://localhost:5173/orders
  จัดการเมนู   http://localhost:5173/admin/menu
MSG