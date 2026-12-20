# Kitchen Garden — 3D Restaurant & Digital Menu (prototype)

Walk into a 3D cafe, sit at a table, preview dishes in 3D on your plate, chat with an AI waiter, and send the order to the restaurant over WhatsApp.

## Matched to the real restaurant

The dining hall is modelled from public photos of Kitchen Garden, Mohali. It has:

- a long hall with white marble tiles, artificial-grass walls and ceiling, a grey board wall with green and orange vertical-garden panels, and wall fans;
- square dark-wood tables, with red velvet seats on one side and black leather booths on the other, separated by wooden planter boxes;
- a bright glass entrance with a Buddha statue, plus a counter with a grass panel, payment stickers and the yellow "KITCHEN GARDEN" sign;
- the restaurant's Buddha and elephant relief murals on the back wall, using the real photos in `assets/photos/`.

The murals only load through a local server (Option B below). When you open `index.html` directly, the browser blocks photo textures, so placeholder art is shown instead. These photos are copyrighted, so get the restaurant's permission before publishing.

## Game layer

- **Arjun, the 3D waiter:** waits near the entrance and walks over when you sit. He speaks in a speech bubble, makes a serving gesture when a dish arrives, and opens the chat when you click him.
- **Other guests:** some tables are occupied by animated diners with food in front of them.
- **Quests and coins:** take a seat, talk to the waiter, preview dishes, walk 30 m, find 3 hidden golden spoons, and place an order (open the 🪙 button in the top bar).
- **Levels unlock real discounts:** Regular gives 5% (`KGREG5`), Foodie 10% (`KGFOODIE10`) and VIP 15% (`KGVIP15`). The discount is applied in the cart and included in the WhatsApp order, so staff can verify it. Ask Arjun for a "hint" to find the spoons.

## Run it

**Option A: just open it.** Double-click `index.html`. An internet connection is needed for Three.js and the fonts, which load from a CDN.

**Option B: local server (recommended, and needed to test on your phone)**

```bash
cd restaurant-prototype
python -m http.server 5500        # or: npx serve .
```

Open http://localhost:5500. On a phone on the same Wi-Fi, open `http://<your-PC-IP>:5500`.

## Customise

Everything is in `js/data.js`:

| Setting | What it does |
|---|---|
| `whatsappNumber` | Number that receives orders (country code + number, digits only) |
| `gstRate` | Tax on the bill (default 5%) |
| `KG.menu` | Dishes, prices (INR), ingredients, allergens |
| `llm.endpoint` | Optional OpenAI-compatible endpoint for the AI waiter (use your own backend proxy, never a real key in the browser) |
| `ambientAudioUrl` | Optional mp3 to replace the synthesized jazz and chatter |

After editing JS files, bump `APP_VERSION` in `index.html` so browsers don't use cached copies.

## Files

| File | Role |
|---|---|
| `index.html` | Page layout and CDN bootstrap |
| `css/styles.css` | Glassmorphism UI with responsive bottom sheets on mobile |
| `js/scene.js` | Room, furniture, lights, table picking, seated, orbit and walk cameras |
| `js/people.js` | Waiter avatar (walking, gestures, speech bubble) and seated guests |
| `js/game.js` | Quests, coins, levels, reward codes, golden spoons |
| `js/food.js` | Procedural 3D dishes (swap these for `.glb` models later) |
| `js/textures.js` | Canvas-generated wood, brick, plaster and signage |
| `js/audio.js` | Web Audio jazz trio and cafe murmur |
| `js/waiter.js` | Rule-based AI waiter with an optional LLM hook |
| `js/cart.js` | Cart, GST, order ID, WhatsApp message |
| `js/main.js` | UI wiring |

## Controls

- **Orbit (default):** drag to rotate, scroll or pinch to zoom, right-drag to pan. Click a glowing table to sit down.
- **Walk:** WASD or the arrow keys to move (Shift to go faster), drag to look. Phones get an on-screen joystick.
- **Seated:** drag to inspect the dish. Esc or **Stand up** returns you to the room.
