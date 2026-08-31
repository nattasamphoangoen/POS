import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'customer', component: () => import('../views/CustomerView.vue'), meta: { title: 'สั่งเครื่องดื่ม' } },
  { path: '/pos', name: 'pos', component: () => import('../views/PosView.vue'), meta: { title: 'หน้าขาย' } },
  { path: '/orders', name: 'orders', component: () => import('../views/OrderQueueView.vue'), meta: { title: 'คิวออเดอร์' } },
  { path: '/admin/menu', name: 'menu-admin', component: () => import('../views/MenuAdminView.vue'), meta: { title: 'จัดการเมนู' } },
]

const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes })
router.afterEach((to) => { document.title = `${to.meta.title || ''} · Coffee POS` })
export default router
