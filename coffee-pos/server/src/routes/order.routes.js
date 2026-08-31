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
