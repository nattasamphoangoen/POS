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
