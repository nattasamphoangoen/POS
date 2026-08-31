# วิธีการ Build และ Deploy ระบบ Coffee POS บน IIS (พอร์ต 3001)

คู่มือวิธีการทำ (How-To) ทีละขั้นตอน ตั้งแต่การแก้โค้ด, การ Build, การนำไฟล์ขึ้น IIS, ไปจนถึงการตั้งค่าบน IIS โดยไม่ต้องรัน Process ภายนอกค้างไว้

---

## สรุปภาพรวมตำแหน่งระบบ

- **Web Client (Frontend)** &rarr; `D:\Test\iis\test\coffee-pos-web` (URL: `https://localhost:3001/coffee-pos-web/`)
- **API Server (Backend)** &rarr; `D:\Test\iis\test\coffee-pos-api` (URL: `https://localhost:3001/coffee-pos-api/`)
- **MongoDB** &rarr; พอร์ต `27017` (ไม่ต้องแก้ไขอะไร)

---

## ขั้นตอนที่ 1: การแก้ไขโค้ดเตรียมความพร้อมก่อน Build

### 1.1 ฝั่ง Web Client (`d:\Test\POS\coffee-pos\client`)

1. **แก้ไฟล์ `vite.config.js`**
   - เพิ่ม `base: '/coffee-pos-web/'` เพื่อให้ path ของไฟล์ JS/CSS ขึ้นต้นด้วย `/coffee-pos-web/`

   ```javascript
   export default defineConfig({
     base: '/coffee-pos-web/',
     plugins: [vue(), tailwindcss()],
     ...
   })
   ```

2. **แก้ไฟล์ `src/router/index.js`**
   - ส่ง `import.meta.env.BASE_URL` เข้า `createWebHistory()` เพื่อให้ Router รู้จัก Base Path

   ```javascript
   const router = createRouter({
     history: createWebHistory(import.meta.env.BASE_URL),
     routes,
   });
   ```

3. **แก้ไฟล์ `src/api/http.js`**
   - กำหนดให้ Axios ชี้ไปที่ `/coffee-pos-api/api`

   ```javascript
   const apiBase = import.meta.env.VITE_API_URL || "/coffee-pos-api/api";
   const http = axios.create({ baseURL: apiBase, timeout: 10000 });
   ```

4. **แก้ไฟล์ `src/api/socket.js`**
   - กำหนดให้ Socket.IO เชื่อมต่อผ่าน path `/coffee-pos-api/socket.io`
   ```javascript
   import { io } from "socket.io-client";
   export const socket = io("/", {
     path: "/coffee-pos-api/socket.io",
     autoConnect: true,
     transports: ["websocket", "polling"],
   });
   ```

---

### 1.2 ฝั่ง API Server (`d:\Test\POS\coffee-pos\server`)

1. **แก้ไฟล์ `src/index.js`**
   - ให้รับ Port ไดนามิกจาก IIS ผ่าน `process.env.ASPNETCORE_PORT`
   - ใส่ Middleware ตัด Prefix `/coffee-pos-api` ออกอัตโนมัติ

   ```javascript
   // URL Normalization Middleware
   app.use((req, res, next) => {
     if (req.url.startsWith("/coffee-pos-api/")) {
       req.url = req.url.slice("/coffee-pos-api".length);
     } else if (req.url === "/coffee-pos-api") {
       req.url = "/";
     }
     next();
   });

   // Port จาก IIS
   const PORT = process.env.ASPNETCORE_PORT || process.env.PORT || 5000;
   connectDB().then(() => {
     server.listen(PORT, "127.0.0.1", () =>
       console.log(`Listening on ${PORT}`),
     );
   });
   ```

---

## ขั้นตอนที่ 2: วิธีการ Build และ Deploy Web Client

เปิด PowerShell แล้วทำตามขั้นตอนดังนี้:

### 2.1 สั่ง Build โค้ด Client

```powershell
cd d:\Test\POS\coffee-pos\client

# 1. ติดตั้ง dependencies (ทำครั้งแรกหรือเมื่อมีการเพิ่มแพ็กเกจ)
npm install

# 2. สั่ง build ไฟล์ production (ผลลัพธ์จะอยู่ในโฟลเดอร์ dist)
npm run build
```

### 2.2 คัดลอกไฟล์ขึ้น IIS

```powershell
# 1. สร้างโฟลเดอร์ปลายทาง
New-Item -Path 'D:\Test\iis\test\coffee-pos-web' -ItemType Directory -Force

# 2. คัดลอกไฟล์ทั้งหมดจาก dist ไปวางที่ IIS
Copy-Item -Path 'dist\*' -Destination 'D:\Test\iis\test\coffee-pos-web' -Recurse -Force
```

### 2.3 สร้างไฟล์ `web.config` สำหรับ Client

สร้างไฟล์ `D:\Test\iis\test\coffee-pos-web\web.config` แล้ววางโค้ดนี้:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <clear />
        <rule name="SPA Fallback" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/coffee-pos-web/index.html" />
        </rule>
      </rules>
    </rewrite>
    <staticContent>
      <remove fileExtension=".json" />
      <mimeMap fileExtension=".json" mimeType="application/json" />
    </staticContent>
  </system.webServer>
</configuration>
```

---

## ขั้นตอนที่ 3: วิธีการ Deploy API Server

### 3.1 คัดลอกไฟล์ Server ขึ้น IIS

```powershell
# 1. สร้างโฟลเดอร์ปลายทางและโฟลเดอร์เก็บ logs
New-Item -Path 'D:\Test\iis\test\coffee-pos-api\logs' -ItemType Directory -Force

# 2. คัดลอก Source code และไฟล์คอนฟิก
Copy-Item -Path 'd:\Test\POS\coffee-pos\server\src' -Destination 'D:\Test\iis\test\coffee-pos-api\src' -Recurse -Force
Copy-Item -Path 'd:\Test\POS\coffee-pos\server\package*.json' -Destination 'D:\Test\iis\test\coffee-pos-api\' -Force
Copy-Item -Path 'd:\Test\POS\coffee-pos\server\.env' -Destination 'D:\Test\iis\test\coffee-pos-api\.env' -Force
```

### 3.2 ติดตั้ง Dependencies ฝั่ง Server บน IIS

```powershell
npm install --omit=dev --prefix 'D:\Test\iis\test\coffee-pos-api'
```

### 3.3 สร้างไฟล์ `web.config` สำหรับ Server

สร้างไฟล์ `D:\Test\iis\test\coffee-pos-api\web.config` แล้ววางโค้ดนี้ (เพื่อให้ IIS รัน `node.exe` ให้อัตโนมัติ):

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="aspNetCore" path="*" verb="*" modules="AspNetCoreModuleV2" resourceType="Unspecified" />
    </handlers>
    <aspNetCore processPath="C:\Program Files\nodejs\node.exe"
                arguments=".\src\index.js"
                stdoutLogEnabled="true"
                stdoutLogFile=".\logs\stdout"
                hostingModel="OutOfProcess"
                startupTimeLimit="120"
                processesPerApplication="1">
      <environmentVariables>
        <environmentVariable name="NODE_ENV" value="production" />
      </environmentVariables>
    </aspNetCore>
    <httpErrors existingResponse="PassThrough" />
  </system.webServer>
</configuration>
```

---

## ขั้นตอนที่ 4: วิธีการตั้งค่าบน IIS (ผูก Applications)

เปิด PowerShell ด้วยสิทธิ์ **Administrator** แล้วรันคำสั่ง:

```powershell
Import-Module WebAdministration

# 1. สร้าง Application สำหรับ Web Client (ถ้ายังไม่มี)
if (!(Get-WebApplication -Site 'test' -Name 'coffee-pos-web' -ErrorAction SilentlyContinue)) {
    New-WebApplication -Site 'test' -Name 'coffee-pos-web' -PhysicalPath 'D:\Test\iis\test\coffee-pos-web' -ApplicationPool 'GJ'
}

# 2. สร้าง Application สำหรับ API Server (ถ้ายังไม่มี)
if (!(Get-WebApplication -Site 'test' -Name 'coffee-pos-api' -ErrorAction SilentlyContinue)) {
    New-WebApplication -Site 'test' -Name 'coffee-pos-api' -PhysicalPath 'D:\Test\iis\test\coffee-pos-api' -ApplicationPool 'GJ'
}

# 3. สั่ง Restart App Pool
Restart-WebAppPool -Name 'GJ'
```

---

## ขั้นตอนที่ 5: วิธีทดสอบระบบ

1. **ทดสอบ API ผ่าน Terminal:**
   ```powershell
   curl.exe -k -i https://localhost:3001/coffee-pos-api/api/health
   # ต้องได้ HTTP 200 และ {"ok":true,"server":"iis-node",...}
   ```
2. **ทดสอบดึงเมนูผ่าน Terminal:**
   ```powershell
   curl.exe -k -i https://localhost:3001/coffee-pos-api/api/menu
   # ต้องได้ JSON รายการเมนู
   ```
3. **ทดสอบใช้งานผ่าน Web Browser:**
   - เปิด: `https://localhost:3001/coffee-pos-web/`
   - ทดสอบสั่งเครื่องดื่ม, ดูหน้าขาย (`/pos`), ดูคิวออเดอร์ (`/orders`), และจัดการเมนู (`/admin/menu`)

---

## ⚡ สรุปคำสั่งสำหรับการ Build & Redeploy ในครั้งถัดไป (Quick Script)

เมื่อมีการแก้ไขโค้ดแล้วต้องการ Build และ Deploy ใหม่ทั้งหมด ให้รันชุดคำสั่งนี้:

```powershell
# 1. Build Client ใหม่
cd d:\Test\POS\coffee-pos\client
npm run build

# 2. คัดลอก Client ขึ้น IIS
Copy-Item -Path 'dist\*' -Destination 'D:\Test\iis\test\coffee-pos-web' -Recurse -Force

# 3. คัดลอก Server ขึ้น IIS
Copy-Item -Path 'd:\Test\POS\coffee-pos\server\src\*' -Destination 'D:\Test\iis\test\coffee-pos-api\src' -Recurse -Force

# 4. Restart App Pool บน IIS
Import-Module WebAdministration
Restart-WebAppPool -Name 'GJ'
```

## ภาพรวมสถาปัตยกรรมและโครงสร้างไดเรกทอรี

```
d:\Test\POS\                         <-- โฟลเดอร์ Workspace พัฒนาต้นฉบับ
├── coffee-pos\
│   ├── client\                      <-- Source Code Frontend (Vue 3 + Vite)
│   │   ├── src\
│   │   ├── package.json
│   │   ├── vite.config.js
│   │   └── dist\                    <-- โฟลเดอร์ผลลัพธ์จากการ Build
│   └── server\                      <-- Source Code Backend (Node.js + Express)
│       ├── src\
│       ├── package.json
│       └── .env
│
D:\Test\iis\test\                    <-- โฟลเดอร์ปลายทางที่ IIS ใช้งานจริง (Port 3001)
├── coffee-pos-web\                  <-- IIS Application: /coffee-pos-web
│   ├── assets\                      <-- Bundled CSS / JS chunks
│   ├── index.html                   <-- Web Entry Point
│   └── web.config                   <-- SPA Fallback Rewrite Rules
│
└── coffee-pos-api\                  <-- IIS Application: /coffee-pos-api
    ├── node_modules\                <-- Production Dependencies
    ├── src\                         <-- Backend Code
    ├── logs\                        <-- บันทึก stdout จาก IIS ANCM
    ├── .env                         <-- Runtime Environment Config
    ├── package.json
    └── web.config                   <-- AspNetCoreModuleV2 Handler Config
```
