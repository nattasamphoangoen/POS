# Coffee POS — Vue 3 + Tailwind + Express + MongoDB

## เริ่มใช้งาน
1. เปิด MongoDB:  docker run -d -p 27017:27017 --name mongo-coffee mongo:7
2. npm install && npm run install:all
3. npm run seed
4. npm run dev

- ลูกค้า      http://localhost:5173/
- หน้าขาย     http://localhost:5173/pos
- คิวออเดอร์  http://localhost:5173/orders
- จัดการเมนู  http://localhost:5173/admin/menu
