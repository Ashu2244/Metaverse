# Kitchen Garden — See in 3D

A one-page site for Kitchen Garden, Mohali. The homepage shows only the restaurant name and a **See in 3D** button, which opens a walkable 3D model of the dining hall where guests can sit at a table, see dishes in 3D, chat with a waiter, visit the open kitchen and order or book over WhatsApp.

Live: https://table3d-five.vercel.app (Vercel, auto-deploys from `main`) · https://ashu2244.github.io/Metaverse/ (GitHub Pages)

## What's in it

- **Homepage:** the restaurant name, its real storefront photo and one "See in 3D" button. It's plain HTML and CSS, so it shows instantly while the 3D engine downloads in the background.
- **3D view:** a model of the dining hall built from public photos of the restaurant: marble floor, grass walls and ceiling, red velvet seats and black leather booths, planter boxes, the glass entrance with the Buddha statue, the counter with its yellow sign, and the real Buddha and elephant murals. Photographed marble, wood, leather and velvet textures, warm restaurant HDRI lighting, scanned plants and chairs, and rigged people make the hall read closer to a real room. Phones load lighter character models. A waiter and a few guests make it feel lived-in.
- **Open kitchen:** an arch at the back of the hall leads into a walkable kitchen with three animated stations — Ramesh on the kadhai, Iqbal at the tandoor, and Mei on the wok. Steam and ember particles stay capped, and cooking sounds rise when you get close (while ambient sound is on). Tap a chef for a short greeting. **Visit Kitchen** jumps there; **Back to Dining** returns to the previous Look or Walk view.
- **Controls:** a Home button, a **Look / Walk** toggle (WASD on desktop, a joystick on phones), an ambient sound toggle, **Visit Kitchen** and the order (cart) button. Rendering pauses while the homepage is showing.
- **Tables:** free tables glow faintly and highlight on hover. Clicking one glides the camera into a seat; the waiter walks over. **Open Menu** shows six dishes from the real menu card; tapping a dish puts a 3D model of it on your plate, which you can drag around to see from any side. **Stand Up** returns to Look or Walk.
- **Guests:** seated diners show a speech-bubble marker. Tap one to lean in and chat — each table has its own order and opinion.
- **Ask Waiter:** a chat with quick replies ("Best sellers?", "Veg options?", "How spicy?", "Book this table"). Arjun answers in English or Hinglish about dishes, spice, prep time and veg options, and can put a recommended dish on your table. A mic button appears when the browser supports speech recognition, and a speaker toggle lets him read replies aloud. It understands requests like "2 paneer tikka and a cold coffee" and works offline. To use a real AI model, set `KG.config.llm.endpoint` in `js/data.js` to your own backend proxy (never put an API key in the frontend).
- **Order / booking:** the cart drawer has quantity controls, the total in ₹ and optional booking details (date, time, guests, name, note). **Order / Book via WhatsApp** opens WhatsApp with the table number, dishes and total filled in. **Order on Zomato**, **Order on Swiggy** and **Reserve Table (Dineout)** open the partner pages from `js/data.js`.
- **Explore & Unlock:** a top-bar pill tracks three steps — visit the live kitchen, talk to a seated guest, and preview a dish in 3D. Each step awards 25 Foodie Coins; finishing all three unlocks the demo code `KG3D-10OFF`.
- **Owner stats:** open the site with `?stats=1` to see local counts for visits, dish views, and Zomato / Swiggy / Dineout / WhatsApp clicks.

## Change the WhatsApp number or menu

Edit `js/data.js`. `whatsappNumber` is digits only with the country code (currently the number on the restaurant's menu card, 96465 29019). `zomatoUrl`, `swiggyUrl` and `dineoutUrl` are the partner buttons in the order drawer. Each menu item's `id` must match a 3D model builder in `js/food.js`.

## Run locally

```bash
cd restaurant-prototype
python -m http.server 5500        # or: npx serve .
```

Then open http://localhost:5500. Use a local server rather than double-clicking `index.html`. Browsers block photo textures from `file://` pages, so the murals would fall back to placeholder art. The live site works because it's served over https.

After editing JS or CSS, bump `APP_VERSION` and the `styles.css?v=` number in `index.html`, so browsers don't use cached copies.

## Publish an update to GitHub Pages

Vercel picks up every push to `main` on its own. For GitHub Pages, from the repo root (`d:\metaverse`), after committing:

```bash
git subtree split --prefix restaurant-prototype -b gh-pages
git push -f origin gh-pages
```

## Files

| File | Purpose |
|---|---|
| `index.html` | Homepage, 3D view overlays (seat bar, menu, chat, cart), loading curtain, script loader |
| `css/styles.css` | All styles |
| `js/main.js` | Homepage ⇄ 3D view controller, Look/Walk, sound, joystick, scene ↔ UI glue |
| `js/ui.js` | Table tooltip, seated bar, menu panel, waiter chat, diner chat, cart drawer |
| `js/cart.js` | Order state, WhatsApp message, local conversion stats and explorer challenge |
| `js/waiter.js` | The waiter's replies (built-in rules, optional LLM) |
| `js/scene.js` | The restaurant: room, furniture, lights, seating camera, dish on the plate |
| `js/kitchen.js` | Open kitchen, animated chefs, steam and ember particles |
| `js/textures.js` | Procedural textures (marble, grass, leather, velvet…) and photo loading |
| `js/assets.js` | Photographed textures, restaurant HDRI, plant/chair/people models |
| `js/people.js` | Waiter, guest and chef avatars |
| `js/food.js` | 3D dish models |
| `js/audio.js` | Generated jazz, cafe ambience and kitchen sizzle |
| `js/data.js` | Restaurant details, WhatsApp number, partner URLs, reward code and menu |
| `assets/photos/` | Storefront photo and the two wall murals |
| `assets/textures/`, `assets/hdri/`, `assets/models/` | CC0 marble, wood, leather, velvet, plants, chairs and people |

The photos come from public sources. Get the restaurant's permission before promoting the site widely.
