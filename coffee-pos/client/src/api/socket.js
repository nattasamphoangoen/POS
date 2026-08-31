import { io } from 'socket.io-client'
export const socket = io('/', { path: '/coffee-pos-api/socket.io', autoConnect: true, transports: ['websocket', 'polling'] })
