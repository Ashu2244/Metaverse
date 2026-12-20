# Metaverse Restaurant — Product Vision

**Status:** Separate initiative (not part of current voice-billing scope).  
**Goal:** Virtual restaurant experience — user 3D space + 3D menu se order kare, real world mein fulfilment (ghar / table / pickup).

---

## One-liner

Restaurant ka **digital twin**: andar virtual ghoomo, menu 3D mein dekho, order karo — **delivery / logistics** real ecosystem se ho (Zomato/Swiggy ya own channel).

---

## Core experience

| Layer | What |
|--------|------|
| **Presence** | Virtual walk-in — ambience, zones, maybe tables |
| **Discovery** | 3D menu — dishes visually, details, combos |
| **Transaction** | Cart, address, payment, confirmation |
| **Fulfilment** | Kitchen + rider — order actually prepare & deliver |

---

## Fulfilment models (choose early)

### A) Aggregator bridge

- 3D app = front; checkout pe user **Zomato/Swiggy** flow pe jaye (deep link / partner page).
- **Pros:** Existing rider network, trust, coverage.  
- **Cons:** Experience split; APIs usually not “place order for user” freely; ops tied to their rules.

### B) Own ordering + delivery partner

- Orders tumhare system se; kitchen tumhara; delivery **Dunzo / Shadowfax / in-house** etc.  
- **Pros:** End-to-end product control.  
- **Cons:** Logistics + ops scale khud.

**Note:** “Metaverse se direct Zomato order API” realistically rare — product often **menu sync + redirect** or **own stack** hota hai.

---

## Tech (high level — not final)

| Area | Options |
|------|---------|
| **3D (web)** | Three.js, React Three Fiber |
| **3D (app / heavy)** | Unity, Unreal |
| **Backend** | Menu, cart, users, payments, webhooks, order state |
| **Kitchen / ops** | POS or KDS integration — virtual order = real ticket |

---

## Risks / constraints

- Menu, price, service area **real kitchen** ke saath sync — warna trust break.
- 3D on **low-end phones** — performance & fallback (2D menu).
- Payments & compliance (India: GST, invoices if B2B, etc.) — product stage pe define karna.

---

## Phased build (suggested)

1. **Foundation:** 2D ordering + payments + kitchen flow (single outlet pilot).  
2. **3D layer:** Walkthrough + 3D menu on top of same APIs.  
3. **Scale:** Multi-outlet, analytics, A/B on 3D vs 2D conversion.

---

## Open decisions (fill as you go)

- [ ] Single brand pilot vs multi-restaurant platform  
- [ ] Web-first vs native app  
- [ ] Fulfilment: aggregator bridge vs own + delivery partner  
- [ ] City / one outlet for MVP  

---

## Related repo note

Current workspace may contain other experiments (e.g. voice-billing). **Yeh document alag product line** ke liye reference hai — implement jab roadmap lock ho.

---

*Last updated: 2026-04-06*
