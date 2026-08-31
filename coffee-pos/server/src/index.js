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
const io = new Server(server, {
  cors: { origin },
  allowEIO3: true
})

// Support both /coffee-pos-api/socket.io and /socket.io
io.of('/coffee-pos-api')

app.use(cors({ origin }))
app.use(express.json())

// URL rewrite middleware: normalize /coffee-pos-api prefix if forwarded intact
app.use((req, res, next) => {
  if (req.url.startsWith('/coffee-pos-api/')) {
    req.url = req.url.slice('/coffee-pos-api'.length)
  } else if (req.url === '/coffee-pos-api') {
    req.url = '/'
  }
  next()
})

app.get(['/api/health', '/health'], (_, res) => res.json({ ok: true, server: 'iis-node', time: new Date() }))
app.use('/api/menu', menuRoutes)
app.use('/api/orders', orderRoutes(io))

app.use((req, res) => res.status(404).json({ message: 'ไม่พบ endpoint นี้' }))
app.use((err, req, res, _next) => {
  console.error(err)
  res.status(err.status || 400).json({ message: err.message || 'เกิดข้อผิดพลาด' })
})

io.on('connection', (s) => console.log('🔌 connected:', s.id))

const portArgIndex = process.argv.indexOf('--port')
const argPort = portArgIndex !== -1 ? process.argv[portArgIndex + 1] : null
const PORT = process.env.ASPNETCORE_PORT || process.env.HTTP_PLATFORM_PORT || argPort || process.env.PORT || 5000

connectDB()
  .then(() => server.listen(PORT, '127.0.0.1', () => console.log(`🚀 Node backend listening on 127.0.0.1:${PORT}`)))
  .catch((e) => { console.error('DB error:', e); process.exit(1) })

