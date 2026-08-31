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
