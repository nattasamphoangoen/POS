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
