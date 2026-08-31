import axios from 'axios'

const apiBase = import.meta.env.VITE_API_URL || '/coffee-pos-api/api'
const http = axios.create({ baseURL: apiBase, timeout: 10000 })

http.interceptors.response.use(
  (r) => r,
  (err) => Promise.reject(new Error(err.response?.data?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'))
)

export const menuApi = {
  list: (params) => http.get('/menu', { params }).then((r) => r.data),
  create: (body) => http.post('/menu', body).then((r) => r.data),
  update: (id, body) => http.put(`/menu/${id}`, body).then((r) => r.data),
  toggle: (id, isAvailable) => http.patch(`/menu/${id}/availability`, { isAvailable }).then((r) => r.data),
  remove: (id) => http.delete(`/menu/${id}`).then((r) => r.data),
}

export const orderApi = {
  create: (body) => http.post('/orders', body).then((r) => r.data),
  list: (params) => http.get('/orders', { params }).then((r) => r.data),
  setStatus: (id, status) => http.patch(`/orders/${id}/status`, { status }).then((r) => r.data),
  pay: (id, body) => http.post(`/orders/${id}/pay`, body).then((r) => r.data),
  todayReport: () => http.get('/orders/report/today').then((r) => r.data),
}

export default http
