<script setup>
import { ref, onMounted, reactive } from 'vue'
import { menuApi } from '../api/http'

const items = ref([])
const form = reactive({ _id: null, name: '', category: 'drink', price: 0, description: '', image: '' })

const load = async () => { items.value = await menuApi.list({ all: 1 }) }
onMounted(load)

const reset = () => Object.assign(form, { _id: null, name: '', category: 'drink', price: 0, description: '', image: '' })

const save = async () => {
  if (!form.name || form.price < 0) return alert('กรอกชื่อและราคาให้ถูกต้อง')
  form._id ? await menuApi.update(form._id, form) : await menuApi.create(form)
  reset(); load()
}
const edit = (i) => Object.assign(form, { _id: i._id, name: i.name, category: i.category, price: i.price, description: i.description, image: i.image })
const toggle = async (i) => { await menuApi.toggle(i._id, !i.isAvailable); load() }
const remove = async (i) => { if (confirm(`ลบ "${i.name}" ?`)) { await menuApi.remove(i._id); load() } }
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-6">
    <h1 class="text-2xl font-bold mb-5">⚙️ จัดการเมนู</h1>

    <div class="bg-white rounded-2xl border border-stone-200 p-4 mb-6 grid sm:grid-cols-2 gap-3">
      <input v-model="form.name" placeholder="ชื่อเมนู" class="rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <select v-model="form.category" class="rounded-xl border border-stone-300 px-3 py-2 text-sm">
        <option value="drink">เครื่องดื่ม</option>
        <option value="bakery">เบเกอรี่</option>
        <option value="other">อื่นๆ</option>
      </select>
      <input v-model.number="form.price" type="number" placeholder="ราคา" class="rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <input v-model="form.image" placeholder="URL รูปภาพ (ไม่บังคับ)" class="rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <input v-model="form.description" placeholder="คำอธิบาย" class="sm:col-span-2 rounded-xl border border-stone-300 px-3 py-2 text-sm" />
      <div class="sm:col-span-2 flex gap-2">
        <button class="flex-1 py-2.5 rounded-xl bg-brand-600 text-white font-semibold" @click="save">
          {{ form._id ? 'บันทึกการแก้ไข' : 'เพิ่มเมนูใหม่' }}
        </button>
        <button v-if="form._id" class="px-4 rounded-xl border" @click="reset">ยกเลิก</button>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-stone-200 divide-y">
      <div v-for="i in items" :key="i._id" class="flex items-center gap-3 p-3">
        <div class="flex-1">
          <p class="font-medium">{{ i.name }} <span class="text-xs text-stone-400">({{ i.category }})</span></p>
          <p class="text-sm text-stone-500">฿{{ i.price }}</p>
        </div>
        <button class="text-xs px-3 py-1.5 rounded-lg" :class="i.isAvailable ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-200 text-stone-500'" @click="toggle(i)">
          {{ i.isAvailable ? 'พร้อมขาย' : 'หมด' }}
        </button>
        <button class="text-xs px-3 py-1.5 rounded-lg bg-stone-100" @click="edit(i)">แก้ไข</button>
        <button class="text-xs px-3 py-1.5 rounded-lg text-red-500" @click="remove(i)">ลบ</button>
      </div>
    </div>
  </div>
</template>
