<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({ item: Object })
const emit = defineEmits(['close', 'confirm'])

const variantLabel = ref(null)
const addonLabels = ref([])
const note = ref('')
const qty = ref(1)

watch(() => props.item, (v) => {
  variantLabel.value = v?.variants?.[0]?.label || null
  addonLabels.value = []; note.value = ''; qty.value = 1
}, { immediate: true })

const unitPrice = computed(() => {
  if (!props.item) return 0
  const vd = props.item.variants?.find((v) => v.label === variantLabel.value)?.priceDiff || 0
  const ad = addonLabels.value.reduce((s, l) => s + (props.item.addons?.find((a) => a.label === l)?.price || 0), 0)
  return props.item.price + vd + ad
})

const toggleAddon = (label) => {
  const i = addonLabels.value.indexOf(label)
  i >= 0 ? addonLabels.value.splice(i, 1) : addonLabels.value.push(label)
}

const confirm = () => emit('confirm', {
  variantLabel: variantLabel.value,
  addonLabels: [...addonLabels.value],
  note: note.value.trim(),
  qty: qty.value,
})
</script>

<template>
  <Teleport to="body">
    <div v-if="item" class="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div class="absolute inset-0 bg-black/50" @click="emit('close')" />
      <div class="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] overflow-y-auto">
        <div class="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 class="text-xl font-bold">{{ item.name }}</h2>
            <p class="text-sm text-stone-500">ราคาเริ่มต้น ฿{{ item.price }}</p>
          </div>
          <button class="text-stone-400 hover:text-stone-700 text-2xl leading-none" @click="emit('close')">×</button>
        </div>

        <div v-if="item.variants?.length" class="mb-4">
          <p class="text-sm font-semibold mb-2">ตัวเลือก</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="v in item.variants" :key="v.label" @click="variantLabel = v.label"
              class="px-3 py-2 rounded-xl border text-sm transition"
              :class="variantLabel === v.label ? 'bg-brand-600 text-white border-brand-600' : 'border-stone-300 hover:border-brand-400'">
              {{ v.label }}<span v-if="v.priceDiff"> +{{ v.priceDiff }}</span>
            </button>
          </div>
        </div>

        <div v-if="item.addons?.length" class="mb-4">
          <p class="text-sm font-semibold mb-2">เพิ่มเติม</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="a in item.addons" :key="a.label" @click="toggleAddon(a.label)"
              class="px-3 py-2 rounded-xl border text-sm transition"
              :class="addonLabels.includes(a.label) ? 'bg-brand-600 text-white border-brand-600' : 'border-stone-300 hover:border-brand-400'">
              {{ a.label }}<span v-if="a.price"> +{{ a.price }}</span>
            </button>
          </div>
        </div>

        <div class="mb-4">
          <p class="text-sm font-semibold mb-2">หมายเหตุถึงบาริสต้า</p>
          <input v-model="note" maxlength="200" placeholder="เช่น หวานน้อย, ไม่ใส่น้ำแข็ง"
            class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400" />
        </div>

        <div class="flex items-center justify-between mb-5">
          <span class="text-sm font-semibold">จำนวน</span>
          <div class="flex items-center gap-3">
            <button class="w-9 h-9 rounded-full bg-stone-100 text-lg font-bold" @click="qty > 1 && qty--">−</button>
            <span class="w-8 text-center font-semibold">{{ qty }}</span>
            <button class="w-9 h-9 rounded-full bg-stone-100 text-lg font-bold" @click="qty++">+</button>
          </div>
        </div>

        <button @click="confirm" class="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-2xl transition">
          เพิ่มลงตะกร้า · ฿{{ (unitPrice * qty).toLocaleString('th-TH') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>
