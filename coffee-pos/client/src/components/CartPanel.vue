<script setup>
import { useCartStore } from '../stores/cart'
const cart = useCartStore()
defineProps({ showDiscount: Boolean, submitLabel: { type: String, default: 'ส่งออเดอร์' }, loading: Boolean })
const emit = defineEmits(['submit'])
</script>

<template>
  <aside class="bg-white rounded-2xl border border-stone-200 shadow-sm flex flex-col max-h-[calc(100vh-6rem)]">
    <div class="p-4 border-b border-stone-100">
      <h2 class="font-bold text-lg">🧾 รายการที่เลือก <span class="text-stone-400 text-sm">({{ cart.count }})</span></h2>
    </div>

    <div class="flex-1 overflow-y-auto p-4 space-y-3">
      <p v-if="cart.isEmpty" class="text-center text-stone-400 py-10 text-sm">ยังไม่มีรายการ<br />แตะเมนูเพื่อเลือก</p>
      <div v-for="i in cart.items" :key="i.key" class="flex gap-3 border-b border-stone-100 pb-3 last:border-0">
        <div class="flex-1 min-w-0">
          <p class="font-medium text-sm">{{ i.name }}</p>
          <p class="text-xs text-stone-500">
            <span v-if="i.variantLabel">{{ i.variantLabel }}</span>
            <span v-if="i.addonLabels.length"> · {{ i.addonLabels.join(', ') }}</span>
          </p>
          <p v-if="i.note" class="text-xs text-amber-600 italic">“{{ i.note }}”</p>
          <div class="flex items-center gap-2 mt-1.5">
            <button class="w-6 h-6 rounded-md bg-stone-100 text-sm font-bold" @click="cart.dec(i.key)">−</button>
            <span class="text-sm w-5 text-center">{{ i.qty }}</span>
            <button class="w-6 h-6 rounded-md bg-stone-100 text-sm font-bold" @click="cart.inc(i.key)">+</button>
            <button class="text-xs text-red-400 hover:text-red-600 ml-1" @click="cart.remove(i.key)">ลบ</button>
          </div>
        </div>
        <span class="font-semibold text-sm whitespace-nowrap">฿{{ (i.unitPrice * i.qty).toLocaleString('th-TH') }}</span>
      </div>
    </div>

    <div class="p-4 border-t border-stone-100 space-y-3">
      <input v-model="cart.customerName" placeholder="ชื่อผู้สั่ง (ไว้เรียกรับเครื่องดื่ม)"
        class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
      <div v-if="showDiscount" class="flex items-center justify-between text-sm">
        <label class="text-stone-600">ส่วนลด (บาท)</label>
        <input v-model.number="cart.discount" type="number" min="0" class="w-24 rounded-lg border border-stone-300 px-2 py-1 text-right" />
      </div>
      <div class="flex items-center justify-between text-sm text-stone-500">
        <span>ยอดรวม</span><span>฿{{ cart.subtotal.toLocaleString('th-TH') }}</span>
      </div>
      <div class="flex items-center justify-between text-xl font-bold">
        <span>ยอดสุทธิ</span><span class="text-brand-700">฿{{ cart.total.toLocaleString('th-TH') }}</span>
      </div>
      <button :disabled="cart.isEmpty || loading" @click="emit('submit')"
        class="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-stone-300 text-white font-semibold py-3 rounded-2xl transition">
        {{ loading ? 'กำลังดำเนินการ…' : submitLabel }}
      </button>
    </div>
  </aside>
</template>
