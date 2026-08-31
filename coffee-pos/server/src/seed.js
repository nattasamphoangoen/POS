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
