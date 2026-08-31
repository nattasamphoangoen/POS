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
