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
