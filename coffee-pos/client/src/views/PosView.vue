<script setup>
import { ref, computed, onMounted } from 'vue'
import { menuApi, orderApi } from '../api/http'
import { useCartStore } from '../stores/cart'
import MenuCard from '../components/MenuCard.vue'
import ItemOptionModal from '../components/ItemOptionModal.vue'
import CartPanel from '../components/CartPanel.vue'
import PaymentModal from '../components/PaymentModal.vue'

const cart = useCartStore()
const menus = ref([])
const activeCat = ref('all')
const search = ref('')
const selected = ref(null)
const payingOrder = ref(null)
const loading = ref(false)
const receipt = ref(null)
const report = ref({ revenue: 0, orders: 0 })

const cats = [
  { v: 'all', t: 'ทั้งหมด' }, { v: 'drink', t: 'เครื่องดื่ม' },
  { v: 'bakery', t: 'เบเกอรี่' }, { v: 'other', t: 'อื่นๆ' },
]

const filtered = computed(() =>
  menus.value.filter((m) =>
    (activeCat.value === 'all' || m.category === activeCat.value) &&
    m.name.toLowerCase().includes(search.value.toLowerCase()))
)

const load = async () => {
  menus.value = await menuApi.list()
  report.value = await orderApi.todayReport()
}
onMounted(load)

const checkout = async () => {
  loading.value = true
  try { payingOrder.value = await orderApi.create(cart.toPayload('pos')) }
  catch (e) { alert(e.message) } finally { loading.value = false }
}

const pay = async ({ method, received }) => {
  loading.value = true
  try {
    receipt.value = await orderApi.pay(payingOrder.value._id, { method, received })
    payingOrder.value = null
    cart.clear()
    report.value = await orderApi.todayReport()
  } catch (e) { alert(e.message) } finally { loading.value = false }
}

const doPrint = () => window.print()
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h1 class="text-2xl font-bold">💳 หน้าขาย</h1>
      <div class="flex gap-3 text-sm">
        <div class="bg-white px-4 py-2 rounded-xl border border-stone-200">
          ยอดขายวันนี้ <span class="font-bold text-brand-700">฿{{ report.revenue.toLocaleString('th-TH') }}</span>
        </div>
        <div class="bg-white px-4 py-2 rounded-xl border border-stone-200">
          บิล <span class="font-bold">{{ report.orders }}</span>
        </div>
      </div>
    </div>

    <div class="grid lg:grid-cols-[1fr_360px] gap-6">
      <div>
        <div class="flex flex-wrap gap-2 mb-4">
          <input v-model="search" placeholder="🔍 ค้นหาเมนู…"
            class="flex-1 min-w-40 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
          <button v-for="c in cats" :key="c.v" @click="activeCat = c.v"
            class="px-4 py-2 rounded-xl text-sm border transition"
            :class="activeCat === c.v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-stone-200'">
            {{ c.t }}
          </button>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <MenuCard v-for="m in filtered" :key="m._id" :item="m" @select="selected = $event" />
        </div>
      </div>

      <div class="sticky top-20 self-start">
        <CartPanel show-discount submit-label="ไปหน้าชำระเงิน" :loading="loading" @submit="checkout" />
      </div>
    </div>

    <ItemOptionModal :item="selected" @close="selected = null" @confirm="(o) => { cart.add(selected, o); selected = null }" />
    <PaymentModal :order="payingOrder" :loading="loading" @close="payingOrder = null" @pay="pay" />

    <Teleport to="body">
      <div v-if="receipt" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/50" @click="receipt = null" />
        <div class="relative bg-white w-full max-w-xs rounded-2xl p-6 font-mono text-sm">
          <p class="text-center font-bold text-base">Bean &amp; Brew</p>
          <p class="text-center text-xs text-stone-500 mb-3">
            #{{ receipt.orderNo }} · {{ new Date(receipt.payment.paidAt).toLocaleString('th-TH') }}
          </p>
          <div class="border-y border-dashed py-2 space-y-1">
            <div v-for="(i, idx) in receipt.items" :key="idx" class="flex justify-between gap-2">
              <span>{{ i.qty }}× {{ i.name }}</span><span>{{ i.lineTotal }}</span>
            </div>
          </div>
          <div class="py-2 space-y-1">
            <div class="flex justify-between"><span>รวม</span><span>{{ receipt.subtotal }}</span></div>
            <div v-if="receipt.discount" class="flex justify-between"><span>ส่วนลด</span><span>-{{ receipt.discount }}</span></div>
            <div class="flex justify-between font-bold text-base"><span>สุทธิ</span><span>{{ receipt.total }}</span></div>
            <div class="flex justify-between"><span>รับ ({{ receipt.payment.method }})</span><span>{{ receipt.payment.received }}</span></div>
            <div class="flex justify-between"><span>ทอน</span><span>{{ receipt.payment.change }}</span></div>
          </div>
          <p class="text-center text-xs mt-2">ขอบคุณที่ใช้บริการ 🙏</p>
          <div class="flex gap-2 mt-4">
            <button class="flex-1 py-2 rounded-xl border" @click="doPrint">พิมพ์</button>
            <button class="flex-1 py-2 rounded-xl bg-brand-600 text-white" @click="receipt = null">ปิด</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
