<script setup>
defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['select'])
const baht = (n) => `฿${Number(n).toLocaleString('th-TH')}`
</script>

<template>
  <button :disabled="!item.isAvailable" @click="emit('select', item)"
    class="group text-left bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm
           hover:shadow-lg hover:-translate-y-0.5 transition disabled:opacity-45
           disabled:cursor-not-allowed disabled:hover:translate-y-0">
    <div class="aspect-4/3 bg-brand-100 flex items-center justify-center overflow-hidden">
      <img v-if="item.image" :src="item.image" :alt="item.name" class="w-full h-full object-cover group-hover:scale-105 transition" />
      <span v-else class="text-4xl">{{ item.category === 'bakery' ? '🥐' : item.category === 'other' ? '🛍️' : '☕' }}</span>
    </div>
    <div class="p-3">
      <div class="flex items-start justify-between gap-2">
        <h3 class="font-semibold leading-snug">{{ item.name }}</h3>
        <span class="text-brand-600 font-bold whitespace-nowrap">{{ baht(item.price) }}</span>
      </div>
      <p v-if="item.description" class="text-xs text-stone-500 mt-1 line-clamp-2">{{ item.description }}</p>
      <p v-if="!item.isAvailable" class="text-xs text-red-500 mt-1 font-medium">หมดชั่วคราว</p>
    </div>
  </button>
</template>
