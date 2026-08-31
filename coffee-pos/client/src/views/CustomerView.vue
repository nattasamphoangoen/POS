<script setup>
import { ref, computed, onMounted } from 'vue'
import { menuApi, orderApi } from '../api/http'
import { useCartStore } from '../stores/cart'
import MenuCard from '../components/MenuCard.vue'
import ItemOptionModal from '../components/ItemOptionModal.vue'
import CartPanel from '../components/CartPanel.vue'

const cart = useCartStore()
const menus = ref([])
const activeCat = ref('all')
const selected = ref(null)
const loading = ref(false)
const submitted = ref(null)
const error = ref('')
const mobileCartOpen = ref(false)

const cats = [
  { v: 'all', t: 'ทั้งหมด' }, { v: 'drink', t: '☕ เครื่องดื่ม' },
  { v: 'bakery', t: '🥐 เบเกอรี่' }, { v: 'other', t: '🛍️ อื่นๆ' },
]

const filtered = computed(() =>
  activeCat.value === 'all' ? menus.value : menus.value.filter((m) => m.category === activeCat.value)
)

onMounted(async () => {
  try { menus.value = await menuApi.list() } catch (e) { error.value = e.message }
})

const onConfirm = (opts) => { cart.add(selected.value, opts); selected.value = null }

const submit = async () => {
  loading.value = true; error.value = ''
  try {
    submitted.value = await orderApi.create(cart.toPayload('customer'))
    cart.clear(); mobileCartOpen.value = false
  } catch (e) { error.value = e.message } finally { loading.value = false }
}
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6 pb-24 lg:pb-6">
    <div v-if="submitted" class="max-w-md mx-auto bg-white rounded-3xl p-8 text-center shadow-sm">
      <div class="text-6xl mb-3">✅</div>
      <h2 class="text-2xl font-bold">ส่งรายการให้ผู้ขายแล้ว</h2>
      <p class="text-stone-500 mt-1">กรุณาแจ้งหมายเลขนี้ที่เคาน์เตอร์เพื่อชำระเงิน</p>
      <p class="text-4xl font-bold text-brand-700 my-5">#{{ submitted.orderNo }}</p>
      <ul class="text-left text-sm space-y-1.5 border-y border-stone-100 py-4">
        <li v-for="(i, idx) in submitted.items" :key="idx" class="flex justify-between gap-3">
          <span>{{ i.qty }}× {{ i.name }}
            <span class="text-stone-400">{{ i.variant?.label }}{{ i.addons.length ? ' +' + i.addons.map(a => a.label).join(',') : '' }}</span>
          </span>
          <span>฿{{ i.lineTotal }}</span>
        </li>
      </ul>
      <p class="flex justify-between font-bold text-lg mt-4">
        <span>ยอดสุทธิ</span><span>฿{{ submitted.total.toLocaleString('th-TH') }}</span>
      </p>
      <button class="mt-6 w-full py-3 rounded-2xl bg-brand-600 text-white font-semibold" @click="submitted = null">สั่งเพิ่ม</button>
    </div>

    <div v-else class="grid lg:grid-cols-[1fr_360px] gap-6">
      <div>
        <h1 class="text-2xl font-bold mb-1">เลือกเมนูของคุณ</h1>
        <p class="text-stone-500 text-sm mb-4">เลือกเสร็จแล้วกดส่งรายการ แล้วไปชำระเงินที่เคาน์เตอร์</p>
        <div class="flex gap-2 mb-5 overflow-x-auto pb-1">
          <button v-for="c in cats" :key="c.v" @click="activeCat = c.v"
            class="px-4 py-2 rounded-full text-sm whitespace-nowrap border transition"
            :class="activeCat === c.v ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-stone-200'">
            {{ c.t }}
          </button>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <MenuCard v-for="m in filtered" :key="m._id" :item="m" @select="selected = $event" />
        </div>
      </div>

      <div class="hidden lg:block sticky top-20 self-start w-full">
        <CartPanel submit-label="ส่งรายการให้ผู้ขาย" :loading="loading" @submit="submit" />
        <p v-if="error" class="text-red-500 text-sm mt-2">{{ error }}</p>
      </div>
    </div>

    <div v-if="!submitted && cart.count" class="lg:hidden fixed bottom-0 inset-x-0 z-40 p-3 bg-white border-t">
      <button class="w-full bg-brand-600 text-white py-3 rounded-2xl font-semibold flex justify-between px-5" @click="mobileCartOpen = true">
        <span>ตะกร้า {{ cart.count }} รายการ</span><span>฿{{ cart.total.toLocaleString('th-TH') }}</span>
      </button>
    </div>

    <Teleport to="body">
      <div v-if="mobileCartOpen" class="lg:hidden fixed inset-0 z-50 flex items-end">
        <div class="absolute inset-0 bg-black/50" @click="mobileCartOpen = false" />
        <div class="relative w-full p-3">
          <CartPanel submit-label="ส่งรายการให้ผู้ขาย" :loading="loading" @submit="submit" />
        </div>
      </div>
    </Teleport>

    <ItemOptionModal :item="selected" @close="selected = null" @confirm="onConfirm" />
  </div>
</template>
