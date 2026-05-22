# 🐱 PopCat.click — Workflow & Logic Analysis

> **เว็บไซต์**: [https://popcat.click/](https://popcat.click/)
> **ผู้พัฒนา**: Rain O'Sullivan, Freddy Heppell, Edward Hails
> **Tech Stack**: Vue.js 2 + Webpack + Howler.js + Axios + Cloudflare

---

## 📸 ภาพรวมหน้าเว็บ

````carousel
![PopCat หุบปาก — สถานะปกติ](C:\Users\Lenovo\.gemini\antigravity\brain\cee3e4ce-b2ca-4517-b364-b2e9d5097660\popcat_closed_mouth.png)
<!-- slide -->
![PopCat อ้าปาก — สถานะเมื่อกดคลิก](C:\Users\Lenovo\.gemini\antigravity\brain\cee3e4ce-b2ca-4517-b364-b2e9d5097660\popcat_open_mouth.png)
````

---

## 1. 🏗️ สถาปัตยกรรม (Architecture)

```mermaid
graph TB
    subgraph Frontend
        A["Vue.js 2 SPA"] --> B["App Component"]
        B --> C["Header Component"]
        B --> D["Cat Component"]
        B --> E["Footer Component"]
        E --> F["Leaderboard Component"]
        E --> G["StyledAd Component"]
    end

    subgraph Backend
        H["stats.popcat.click<br/>(Stats API)"]
        I["leaderboard.popcat.click<br/>(Leaderboard API)"]
        J["Cloudflare CDN<br/>(GeoIP / Trace)"]
    end

    subgraph Storage
        K["Cookies<br/>(Local State)"]
    end

    D -->|"pointerdown / keydown"| B
    B -->|"POST ทุก 30 วินาที"| H
    F -->|"GET ทุก 5 วินาที"| I
    B -->|"GET /cdn-cgi/trace"| J
    B <-->|"อ่าน/เขียน"| K
```

### Component Tree

| Component | หน้าที่ |
|-----------|---------|
| **App** | Component หลัก จัดการ state ทั้งหมด (open, counter, accumulator, bot, location) |
| **Header** | แสดงโลโก้ POPCAT และลิงก์ไปยังโปรเจกต์อื่น (MaxwellCat, Shop, SpinningRat) |
| **Cat** | แสดงรูปแมว (ปากปิด/เปิด) และตัวนับคลิก |
| **Footer** | ครอบ Leaderboard, Ads และ Cookie notice |
| **Leaderboard** | แสดง ranking ประเทศ แบบ real-time |
| **AnimatedNumber** | Animate ตัวเลขจาก old → new ด้วย requestAnimationFrame |
| **Flag** | แสดงธงชาติ (CSS emoji flags / SVG สำหรับเนปาล) |
| **StyledAd** | จัดการโฆษณา desktop/mobile |

---

## 2. 🖱️ Workflow หลักของผู้ใช้

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant App as Vue App
    participant Cookie as Cookie Storage
    participant Stats as stats.popcat.click
    participant LB as leaderboard.popcat.click
    participant CF as Cloudflare CDN

    Note over User, CF: === Phase 1: โหลดหน้าเว็บ ===
    User->>Browser: เปิด popcat.click
    Browser->>App: Mount Vue App
    App->>Cookie: อ่าน pop_count, country, bot
    App->>CF: GET /cdn-cgi/trace (ระบุประเทศ)
    CF-->>App: loc=TH (ตัวอย่าง)
    App->>LB: GET leaderboard data
    LB-->>App: JSON [{Code, Name, Pops}, ...]

    Note over User, CF: === Phase 2: คลิกแมว ===
    User->>Browser: pointerdown / keydown
    Browser->>App: op() handler
    App->>App: open = true (แมวอ้าปาก)
    App->>App: เล่นเสียง pop (สุ่ม 1 ใน 4)
    App->>App: counter++ & accumulator++
    App->>Cookie: บันทึก pop_count

    User->>Browser: pointerup / keyup
    Browser->>App: p() handler
    App->>App: open = false (แมวหุบปาก, delay 25ms)

    Note over User, CF: === Phase 3: ส่งข้อมูลไป Server ===
    App->>App: setInterval ทุก 30 วินาที
    App->>Stats: POST /pop?pop_count=N&token=T
    Stats-->>App: {Location, Token}
    App->>App: reset accumulator = 0

    Note over User, CF: === Phase 4: อัพเดท Leaderboard ===
    App->>LB: GET ทุก 5 วินาที
    LB-->>App: updated country rankings
    App->>App: sort by Pops desc, คำนวณ PPS
```

---

## 3. 🔧 Logic แต่ละส่วน (รายละเอียด)

### 3.1 🎯 การจัดการ Click

```javascript
// Event Listeners ที่ลงทะเบียนใน created()
document.addEventListener("pointerdown", this.op)  // กดเมาส์/จอ
document.addEventListener("keydown", this.op)       // กดคีย์บอร์ด
document.addEventListener("pointerup", this.p)      // ปล่อยเมาส์/จอ
document.addEventListener("keyup", this.p)           // ปล่อยคีย์บอร์ด
```

**เมื่อกด (op):**
1. ตรวจสอบว่าไม่ใช่ `event.repeat` (กันการกดค้าง)
2. ตั้ง `open = true` → แมวอ้าปาก
3. เล่นเสียง pop แบบสุ่ม (1 ใน 4 ไฟล์) โดยไม่ซ้ำเสียงก่อนหน้า
4. เพิ่ม `counter++` (ตัวนับส่วนตัว) และ `accumulator++` (ตัวนับรอส่ง server)
5. บันทึก counter ลง Cookie (อายุ 365 วัน)
6. ถ้ายังไม่เคยส่ง stats → เริ่ม `setInterval` ทุก 30 วินาที

**เมื่อปล่อย (p):**
1. รอ 25ms แล้วตั้ง `open = false` → แมวหุบปาก

### 3.2 🔊 ระบบเสียง (Sound Engine)

ใช้ **Howler.js** สำหรับจัดการเสียง:

```
เสียงทั้ง 4 ไฟล์: pops/pop1, pops/pop2, pops/pop3, pops/pop4
รูปแบบ: .ogg (หลัก) + .mp3 (fallback)
```

**Logic การสุ่มเสียง:**
- เก็บ index ปัจจุบันไว้ใน `pop_sound_i`
- เมื่อเล่นเสียงใหม่ → กรองเอาเสียงปัจจุบันออก แล้วสุ่มจาก 3 เสียงที่เหลือ
- ทำให้ไม่มีทางเล่นเสียงซ้ำกัน 2 ครั้งติด

### 3.3 🎨 Animation ตัวนับ

```javascript
// ทุกครั้งที่ counter เปลี่ยน → สุ่ม rotation class
const rotations = ["l", "r", "c", "ll", "rr"]
// CSS class: rot-l, rot-r, rot-c, rot-ll, rot-rr
this.counterRotation = rotations[Math.floor(Math.random() * rotations.length)]
```

ตัวเลขจะแสดงด้วย **transition "pop-out"** พร้อมหมุนเล็กน้อย (tilt) แบบสุ่ม ทำให้ดู dynamic

### 3.4 📡 การส่งข้อมูลไป Server

```
POST https://stats.popcat.click/pop?pop_count={N}&token={T}
```

| Parameter | รายละเอียด |
|-----------|-----------|
| `pop_count` | จำนวนคลิกที่สะสม, **จำกัดสูงสุด 800 ต่อรอบ** |
| `token` | Token ที่ server ส่งกลับมาในรอบก่อน (ป้องกัน replay) |

**กลไก:**
1. ส่งทุก **30 วินาที** (`setInterval(this.sendStats, 30000)`)
2. ถ้า `accumulator === 0` → ไม่ส่ง (ไม่มีการคลิก)
3. ถ้า `bot === true` → ไม่ส่ง (ถูกตรวจจับเป็น bot)
4. Server ตอบกลับมาพร้อม `Location.Code` (ประเทศ) และ `Token` ใหม่

### 3.5 🤖 ระบบตรวจจับ Bot (Anti-Cheat)

```mermaid
flowchart TD
    A["ส่ง stats ไป server"] --> B{"accumulator >= 800?"}
    B -->|"ไม่ใช่"| C["sequential_max_pops = 0<br/>bot = false"]
    B -->|"ใช่ (คลิกเร็วเกิน)"| D["sequential_max_pops++"]
    D --> E{"sequential_max_pops > 10?"}
    E -->|"ไม่ใช่"| F["รอรอบถัดไป"]
    E -->|"ใช่ (เกิน 10 รอบติด)"| G["🚫 bot = true<br/>บันทึก Cookie 12 ชม.<br/>หยุดส่ง stats"]

    style G fill:#ff4444,color:#fff
```

**เงื่อนไขการถูก flag เป็น Bot:**
1. ถ้าใน 30 วินาที คลิกได้ ≥ 800 ครั้ง → ถือว่าน่าสงสัย
2. ถ้าเกิดขึ้น **มากกว่า 10 รอบติดต่อกัน** (>5 นาที ที่คลิก >26.7 ครั้ง/วินาที)
3. จะตั้ง `bot = true` และบันทึก cookie อายุ 0.5 วัน (12 ชั่วโมง)
4. หลังจากนั้น **ทุกคลิกจะไม่ถูกส่งไป server** จนกว่า cookie จะหมดอายุ

> [!WARNING]
> เมื่อถูก flag เป็น bot จะมี CSS class `bot` ถูกเพิ่มที่รูปแมว ซึ่งอาจทำให้หน้าตาเปลี่ยนไป

### 3.6 🌍 ระบบ GeoIP (ระบุประเทศ)

```
GET https://popcat.click/cdn-cgi/trace
→ Response: ... loc=TH ...
```

1. เมื่อโหลดหน้า → เช็ค cookie `country` ก่อน
2. ถ้าไม่มี → เรียก Cloudflare Trace API เพื่อดู IP Location
3. ใช้ regex `/^loc=(.*)$/gm` ดึงรหัสประเทศ
4. Server ก็ส่ง location กลับมาในทุก POST response → อัพเดทได้

### 3.7 🏆 ระบบ Leaderboard

```
GET https://leaderboard.popcat.click
→ Response: { Countries: [{Code, Name, Pops}, ...] }
```

**กลไก:**
1. ดึงข้อมูลทุก **5 วินาที** (`setTimeout(this.fetchLeaderboardData, 5000)`)
2. Sort ตาม `Pops` มากไปน้อย
3. คำนวณ **PPS (Pops Per Second)** จากผลต่างระหว่าง 2 รอบ
4. แสดง Top 3 ใน preview bar (เมื่อ leaderboard ปิดอยู่)
5. แสดงทั้งหมดเมื่อเปิด leaderboard
6. ตัวเลขมี **animated transition** ด้วย `requestAnimationFrame`

**PPS Calculation:**
```javascript
const elapsedSeconds = (Date.now() - this.updated) / 1000
const delta = currentPops - previousPops
const pps = Math.round(delta / elapsedSeconds * 10) / 10
```

---

## 4. 💾 Cookie Storage

| Cookie | ค่า | อายุ | หน้าที่ |
|--------|-----|------|---------|
| `pop_count` | ตัวเลข (จำนวนคลิกทั้งหมด) | 365 วัน | เก็บ counter ส่วนตัว เพื่อแสดงเมื่อกลับมาเปิดใหม่ |
| `country` | รหัสประเทศ 2 ตัว (เช่น "TH") | 12 ชั่วโมง | Cache ประเทศผู้ใช้ |
| `bot` | `true` | 12 ชั่วโมง | Flag ว่าถูกตรวจจับเป็น bot |

---

## 5. 🔄 Data Flow สรุป

```mermaid
flowchart LR
    subgraph Client
        Click["🖱️ คลิก"] --> Counter["counter++<br/>accumulator++"]
        Counter --> CookieW["📝 Cookie: pop_count"]
    end

    subgraph Timer["⏰ ทุก 30 วิ"]
        Counter --> BotCheck{"Bot?"}
        BotCheck -->|"ไม่"| Send["POST /pop"]
        BotCheck -->|"ใช่"| Block["🚫 ไม่ส่ง"]
    end

    subgraph Server
        Send --> StatsAPI["stats.popcat.click"]
        StatsAPI --> Response["Token + Location"]
        Response --> Counter
    end

    subgraph Leaderboard["⏰ ทุก 5 วิ"]
        LBAPI["leaderboard.popcat.click"] --> Rank["🏆 Rankings"]
        Rank --> PPS["คำนวณ PPS"]
    end

    style Block fill:#ff4444,color:#fff
    style Click fill:#4CAF50,color:#fff
```

---

## 6. 🎮 User Experience Flow

```mermaid
stateDiagram-v2
    [*] --> Loading: เปิดเว็บ
    Loading --> Ready: โหลด Vue App + เสียง + GeoIP

    Ready --> Popping: กดเมาส์/คีย์บอร์ด
    Popping --> Ready: ปล่อย (25ms delay)

    Ready --> LeaderboardOpen: คลิก Leaderboard bar
    LeaderboardOpen --> Ready: คลิกปิด

    Popping --> BotDetected: คลิกเร็วเกินไป (>800/30s × 10 รอบ)
    BotDetected --> Ready: Cookie หมดอายุ (12 ชม.)

    note right of Popping
        - แมวอ้าปาก
        - เสียง pop สุ่ม
        - counter++ แบบ animated
        - ส่ง stats ทุก 30 วิ
    end note

    note right of BotDetected
        - หยุดส่ง stats
        - CSS class "bot"
        - Cookie 12 ชม.
    end note
```

---

## 7. 🧩 Technology Stack สรุป

| เทคโนโลยี | ใช้ทำอะไร |
|-----------|----------|
| **Vue.js 2** | Frontend SPA framework |
| **Webpack** | Module bundler (chunk-vendors + app) |
| **Howler.js** | เล่นเสียง pop (cross-browser audio) |
| **Axios** | HTTP requests (POST stats, GET leaderboard, GET trace) |
| **Cloudflare** | CDN, GeoIP detection, challenge platform, analytics |
| **Google Tag Manager** | Analytics tracking (G-WVMPYN9ND5) |
| **Network-N (Kumo)** | Ad management |
| **CSS Emoji Flags** | แสดงธงชาติในรูปแบบ CSS class |

---

## 8. 🔐 Security & Anti-Abuse

| มาตรการ | รายละเอียด |
|---------|-----------|
| **Rate Limit ฝั่ง Client** | จำกัด pop_count สูงสุด 800 ต่อ request |
| **Bot Detection** | ตรวจจับ sequential max pops > 10 รอบ |
| **Token System** | Server ออก token ใหม่ทุกรอบ ป้องกัน replay attack |
| **Key Repeat Block** | ใช้ `event.repeat` ป้องกันการกดคีย์ค้าง |
| **Cloudflare Challenge** | Challenge platform script สำหรับ bot mitigation |
| **Cookie-based Ban** | Ban 12 ชั่วโมงผ่าน cookie เมื่อตรวจพบว่าเป็น bot |

---

## 9. 📊 สรุป Workflow ทั้งหมด

> [!IMPORTANT]
> PopCat.click เป็นเว็บ **competitive clicker game** ระดับโลก ที่ผู้เล่นจากทุกประเทศแข่งกันคลิกแมว แต่ละคลิกนับเป็น "Pop" และรวมเข้ากับยอดประเทศ

**สรุปสั้นๆ:**

1. **เปิดเว็บ** → ระบุประเทศผ่าน Cloudflare GeoIP → โหลด counter จาก Cookie
2. **คลิก/กดคีย์** → แมวอ้าปาก + เสียง pop + counter++ (แสดง animated)
3. **ทุก 30 วินาที** → ส่งจำนวนคลิกสะสมไป server (สูงสุด 800 ต่อรอบ)
4. **Server** → นับรวมเข้าประเทศ + ส่ง token กลับ
5. **Leaderboard** → อัพเดททุก 5 วินาที + แสดง PPS real-time
6. **Anti-bot** → คลิกเร็วเกินไปติดกัน 10 รอบ = โดน ban 12 ชม.
