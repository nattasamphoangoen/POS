##### วิธีใช้

###### สร้างไฟล์ชื่อ setup.sh แล้ววางโค้ดข้างล่างทั้งหมด

###### รัน:

```bash
chmod +x setup.sh
./setup.sh
# Windows: ใช้ Git Bash หรือ WSL รันได้เลย
```

##### setup.sh

##### สรุปคำสั่งหลังรันสคริปต์

```bash
docker run -d -p 27017:27017 --name mongo-coffee mongo:7
cd coffee-pos
npm run seed # ใส่เมนูตัวอย่าง 15 รายการ
npm run dev # รัน server + client พร้อมกัน
# ถ้าใช้ MongoDB Atlas แทน Docker แค่แก้ MONGODB_URI ใน server/.env
```


##### New - POS | is new system --> all system 
```bash
cd New-POS
cd frontent
pnpm start 

```