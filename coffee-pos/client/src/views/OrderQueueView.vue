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
