<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({ order: Object, loading: Boolean })
const emit = defineEmits(['close', 'pay'])

const method = ref('cash')
const received = ref(0)

watch(() => props.order, (o) => { method.value = 'cash'; received.value = o?.total || 0 })

const change = computed(() => Math.max(0, (Number(received.value) || 0) - (props.order?.total || 0)))
const canPay = computed(() => method.value !== 'cash' || Number(received.value) >= (props.order?.total || 0))
const quickCash = computed(() => {
  const t = props.order?.total || 0
  const set = new Set([t, Math.ceil(t / 50) * 50, Math.ceil(t / 100) * 100, 500, 1000])
  return [...set].filter((v) => v >= t).sort((a, b) => a - b).slice(0, 5)
})
const methods = [
  { v: 'cash', t: '💵 เงินสด' },
  { v: 'promptpay', t: '📱 พร้อมเพย์' },
  { v: 'card', t: '💳 บัตร' },
]
</script>

<template>
  <Teleport to="body">
    <div v-if="order" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/50" @click="emit('close')" />
      <div class="relative bg-white w-full max-w-sm rounded-3xl p-6">
        <h2 class="text-xl font-bold mb-1">รับชำระเงิน</h2>
        <p class="text-sm text-stone-500 mb-4">ออเดอร์ #{{ order.orderNo }}</p>

        <div class="bg-brand-50 rounded-2xl p-4 text-center mb-5">
          <p class="text-sm text-stone-500">ยอดที่ต้องชำระ</p>
          <p class="text-4xl font-bold text-brand-700">฿{{ order.total.toLocaleString('th-TH') }}</p>
        </div>

        <div class="grid grid-cols-3 gap-2 mb-4">
          <button v-for="m in methods" :key="m.v" @click="method = m.v"
            class="py-2.5 rounded-xl border text-sm transition"
            :class="method === m.v ? 'bg-brand-600 text-white border-brand-600' : 'border-stone-300'">
            {{ m.t }}
          </button>
        </div>

        <div v-if="method === 'cash'" class="mb-5">
          <label class="text-sm font-semibold">รับเงินมา</label>
          <input v-model.number="received" type="number"
            class="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2.5 text-right text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-brand-400" />
          <div class="flex flex-wrap gap-2 mt-2">
            <button v-for="c in quickCash" :key="c" @click="received = c" class="px-3 py-1.5 text-xs rounded-lg bg-stone-100 hover:bg-stone-200">฿{{ c }}</button>
          </div>
          <div class="flex justify-between mt-3 text-lg">
            <span class="font-semibold">เงินทอน</span>
            <span class="font-bold text-emerald-600">฿{{ change.toLocaleString('th-TH') }}</span>
          </div>
        </div>

        <div v-else-if="method === 'promptpay'" class="mb-5 text-center text-sm text-stone-500">
          ให้ลูกค้าสแกน QR พร้อมเพย์ของร้าน แล้วกดยืนยันเมื่อได้รับเงิน
        </div>

        <div class="flex gap-2">
          <button class="flex-1 py-3 rounded-2xl border border-stone-300 font-medium" @click="emit('close')">ยกเลิก</button>
          <button :disabled="!canPay || loading"
            @click="emit('pay', { method, received: method === 'cash' ? received : order.total })"
            class="flex-[2] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 text-white font-semibold transition">
            {{ loading ? 'กำลังบันทึก…' : 'ยืนยันการชำระเงิน' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
