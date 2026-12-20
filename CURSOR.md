# Kitchen Garden — Customer Ordering (Website + App)

> **Cursor AI: is file ko pehle padho.**  
> Ye project **customer-facing** ordering site/app hai. Orders yahan se place honge aur **voice-billing POS** mein Counter + Kitchen par dikhenge.

---

## 1. Do alag projects — ek system

| Project | Folder | Kaam |
|---------|--------|------|
| **POS (staff)** | `../voice-billing/` | Waiter, Counter, Kitchen, Admin, billing, KOT, GST, offline desktop |
| **Customer ordering (ye project)** | `customer-ordering/` (ye folder) | Public menu, cart, checkout — guest order kare |

**Live POS URL:** https://kitchengarden.premithdigital.com  
**POS deploy:** `cd ../voice-billing && npm run deploy` (FTP Hostinger)

Customer site ka apna domain alag ho sakta hai (e.g. `order.kitchengarden.com` ya subdomain).

---

## 2. End-to-end flow

```
Customer (website / mobile app)
    │
    ├─ GET menu  ──────────► POS API (public menu — abhi banana hai)
    │
    └─ POST order ─────────► POS API aggregator-ingest (webhook key)
                                    │
                                    ▼
                            MySQL `orders` + `order_items`
                                    │
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
            Counter → Live Orders           Kitchen → KOT queue
            (bill + payment)                  (prep + bump)
```

**Payment:** Abhi customer site par online payment **nahi** — Counter POS se bill close hoti hai (cash/UPI/card). Baad mein Razorpay etc. add kar sakte ho.

**Dine-in vs delivery:** Dono support — `delivery_address` bhejo delivery ke liye; khali chhodo pickup/dine-in ke liye.

---

## 3. Is project mein kya banana hai

### Website (priority)
- [ ] Menu categories + items (POS se sync)
- [ ] Cart (qty, add/remove)
- [ ] Checkout: naam, phone, address (optional), notes
- [ ] Place order → POS API
- [ ] Thank you / order ID screen
- [ ] Mobile-friendly UI (restaurant branding — Kitchen Garden)

### App (baad mein — same API)
- [ ] React Native / PWA / Capacitor — website ke APIs reuse
- [ ] Push notifications (optional, baad mein)

### Env config (`.env` — git mein mat daalna)
```env
VITE_POS_API_URL=https://kitchengarden.premithdigital.com
VITE_ORDER_API_KEY=your-aggregator-webhook-key-from-db
```

---

## 4. POS APIs — abhi kya hai, kya chahiye

### 4.1 Menu (customer ke liye public)

| | |
|--|--|
| **Abhi** | `GET /api/menu-items.php` — **login required** (waiter/counter/admin) |
| **Chahiye** | `GET /api/menu-public.php` — bina login, sirf `id, name, price, unit` (optional: categories) |

Jab `menu-public.php` POS mein add ho, customer site yahi call kare.  
Menu edit Admin se hota hai POS mein → customer site ko refresh/poll karna.

**Sample response (target):**
```json
{
  "items": [
    { "id": "dal_makhni", "name": "Dal Makhni", "price": 209, "unit": "plate" }
  ]
}
```

`id` = POS `menu_items` table ki string key — order place karte waqt **same id** `menu_item_key` mein bhejna.

---

### 4.2 Order place karna (webhook)

| | |
|--|--|
| **Endpoint** | `POST /api/aggregator-ingest.php` |
| **Auth** | Header: `X-Aggregator-Key: <secret>` |
| **Key DB mein** | `settings` table → `aggregator_webhook_key` (Admin set kare ya phpMyAdmin) |

**Abhi allowed `platform`:** `zomato`, `swiggy` only  
**POS mein add karna hai:** `web`, `app` (customer ordering ke liye)

**Request body:**
```json
{
  "platform": "web",
  "external_order_id": "WEB-20260426-001",
  "customer_name": "Rahul Sharma",
  "customer_phone": "9876543210",
  "delivery_address": "Sector 17, Mohali",
  "notes": "Less spicy, no onion",
  "items": [
    {
      "id": "dal_makhni",
      "name": "Dal Makhni",
      "qty": 1,
      "price": 209
    }
  ]
}
```

| Field | Zaroori? | Notes |
|-------|----------|-------|
| `platform` | Haan | `web` ya `app` (POS update ke baad) |
| `external_order_id` | Haan | Unique per order — duplicate pe items append hote hain |
| `items` | Haan | Kam se kam 1 line |
| `customer_name` | Optional | Counter par dikhega |
| `customer_phone` | Optional | 10 digit, loyalty ke liye useful |
| `delivery_address` | Delivery ho to | |
| `notes` | Optional | Kitchen instructions |

**Success response:**
```json
{
  "ok": true,
  "orderId": 42,
  "tableId": "WEB-WEB-20260426-001",
  "order_source": "web",
  "external_order_id": "WEB-20260426-001",
  "append": false
}
```

**`external_order_id` generate karo:**  
`WEB-` + date + random/sequence, e.g. `WEB-20260426-143052-7K2`

**CORS:** API already `Access-Control-Allow-Origin` support karti hai. Customer site alag domain se POST kar sakti hai agar key header mein ho.

---

### 4.3 Order status (customer ko dikhane ke liye — optional phase 2)

Abhi **public status API nahi**. Baad mein banana:
- `GET /api/order-status.php?external_order_id=WEB-...&key=...`
- Returns: `prep_status` (`new` → `preparing` → `ready` → `dispatched`)

POS mein `prep_status` column already hai (`phase10-aggregator.sql`).

---

## 5. POS side — files reference (`../voice-billing/`)

| File | Role |
|------|------|
| `api/aggregator-ingest.php` | External orders create (extend for `web`/`app`) |
| `api/live-orders.php` | Counter unified dashboard |
| `api/kitchen-queue.php` | KOT cards + platform badge |
| `api/menu-items.php` | Staff menu (auth) |
| `api/phase10-aggregator.sql` | `order_source`, `delivery_address`, `prep_status` columns |
| `src/main.ts` | Counter Live Orders UI, manual Zomato/Swiggy modals |
| `electron/local-server.mjs` | Offline desktop — aggregator mirror |
| `DESKTOP.md` | Desktop offline + sync docs |
| `FLOW.md` | Staff workflow (waiter → kitchen → counter) |

### `order_source` values

| Value | Matlab |
|-------|--------|
| `dine_in` | Table order (waiter/counter) |
| `zomato` | Zomato |
| `swiggy` | Swiggy |
| `web` | **Customer website** (add karna hai) |
| `app` | **Customer mobile app** (add karna hai) |

### POS UI jahan order dikhega

- **Counter** → Live Orders (filter: All / Dine-in / Zomato / Swiggy — `web` filter bhi add karna)
- **Kitchen** → KOT card par platform badge
- Bill **Counter** se close — `order-close.php`

---

## 6. POS mein abhi TODO (customer site se pehle / saath)

Cursor ko `voice-billing` folder mein ye changes karne chahiye jab user bole:

1. **`aggregator-ingest.php`** — `platform` allow: `web`, `app`  
   - Prefix: `WEB-` / `APP-` for `table_id`
2. **`menu-public.php`** — public read-only menu, no session
3. **`live-orders.php`** — summary + filter mein `web`, `app`
4. **`src/main.ts`** — `OrderSource` type, badges, Live Orders filter tab "Online"
5. **`electron/local-server.mjs`** — same aggregator + menu-public routes (desktop sync)
6. **SQL** — `settings`: `web_ordering_enabled`, optional rate limit key
7. **Deploy** — `npm run deploy`

Customer site **tab tak fully test nahi** jab tak #1–2 deploy na ho.

---

## 7. Security

- **Kabhi** API key frontend public repo mein hardcode mat karo — production mein env variable
- Webhook key sirf server-side proxy se bhejo **ya** key ko accept karo ke customer site directly POS ko call kare (simple but key exposed in browser — acceptable for small resto, better: thin backend proxy)
- Recommended architecture:
  ```
  Customer site → your small API (Vercel/Node) → POS aggregator-ingest
  ```
  Proxy `.env` mein `POS_URL` + `AGGREGATOR_KEY` rakhe.

---

## 8. Tech stack suggestion (ye folder)

| Layer | Suggestion |
|-------|------------|
| Web | Vite + React/TS ya plain HTML — POS jaisa stack optional |
| Styling | Mobile-first, dark green Kitchen Garden theme |
| App | PWA first (installable), phir native wrapper |
| State | Cart = localStorage / zustand |

**POS stack reference:** Vite + TypeScript (`voice-billing/src/main.ts` — single large SPA, usse copy mat karo blindly; customer UI alag simple rakho)

---

## 9. Database (POS MySQL) — relevant columns

```sql
-- orders
order_source        VARCHAR(16)   -- 'web', 'app', 'dine_in', ...
external_order_id   VARCHAR(64)   -- customer order ref
guest_name          VARCHAR(120)
guest_phone         VARCHAR(16)
delivery_address    TEXT
platform_notes      TEXT          -- customer instructions
prep_status         VARCHAR(16)   -- new, preparing, ready, ...
status              VARCHAR(16)   -- open | closed
```

```sql
-- order_items
menu_item_key       VARCHAR(128)  -- same as menu item id
name, qty, price
kitchen_queued_at   -- auto on insert → kitchen sees KOT
```

---

## 10. Testing checklist

1. POS par `aggregator_webhook_key` set karo (phpMyAdmin → `settings`)
2. Postman se test order:
   ```http
   POST https://kitchengarden.premithdigital.com/api/aggregator-ingest.php
   X-Aggregator-Key: YOUR_KEY
   Content-Type: application/json
   ```
3. Counter login `counter1` / `password` → Live Orders mein dikhe
4. Kitchen login `kitchen1` / `password` → KOT dikhe
5. Customer site se same flow

**POS default logins:** `counter1`, `waiter1`, `kitchen1`, `admin` — password `password`

---

## 11. Desktop offline POS (staff)

Staff Windows app alag hai — `voice-billing` Electron.  
Cloud sync se online orders desktop par bhi aa sakte hain (`sync-worker.mjs`).  
Customer site **hamesha cloud POS** ko call kare (`kitchengarden.premithdigital.com`), local `127.0.0.1` ko nahi.

---

## 12. Conversation / history context

- Restaurant: **Kitchen Garden** (Mohali area)
- Existing: voice billing, waiter search, GST, loyalty, Zomato/Swiggy manual + ingest API
- Thermal print fix: 80mm receipt, desktop `kgDesktop.printHtml`
- User ne kaha: customer website + app **is alag folder** mein banayenge jahan se order ho sake
- Ye file is liye hai taaki `customer-ordering` folder Cursor mein khulte hi poora context mil jaye

---

## 13. Quick commands

```powershell
# Customer project (ye folder) — jab scaffold ho
cd customer-ordering
npm install
npm run dev

# POS changes + deploy
cd ../voice-billing
npm run build
npm run deploy

# Desktop installer (staff)
npm run desktop:build
```

---

## 14. Cursor AI — jab user kahe "order site banao"

1. Pehle check karo POS mein `web` platform + `menu-public.php` deployed hai ya nahi
2. Nahi hai to `voice-billing` mein pehle API extend karo, deploy karo
3. Phir is folder mein simple menu + cart + checkout banao
4. API key env se lo; direct browser expose ho to user ko proxy option batao
5. Order success par `external_order_id` customer ko dikhao
6. POS Counter/Kitchen test karne ko bolo

**Mat karo:** customer site se directly bill close / payment — wo Counter ka kaam hai.
