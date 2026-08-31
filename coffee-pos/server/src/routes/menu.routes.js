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
