# Kitchen Garden — See in 3D

A one-page site for Kitchen Garden, Mohali. The homepage shows only the restaurant name and a **See in 3D** button, which opens a walkable 3D model of the dining hall.

Live: https://ashu2244.github.io/Metaverse/

## What's in it

- **Homepage:** the restaurant name, its real storefront photo and one "See in 3D" button. It's plain HTML and CSS, so it shows instantly while the 3D engine downloads in the background.
- **3D view:** a model of the dining hall built from public photos of the restaurant: marble floor, grass walls and ceiling, red velvet seats and black leather booths, planter boxes, the glass entrance with the Buddha statue, the counter with its yellow sign, and the real Buddha and elephant murals. A waiter and a few guests make it feel lived-in.
- **Controls:** a Home button, a **Look / Walk** toggle (WASD on desktop, a joystick on phones) and an ambient jazz-and-chatter sound toggle. Rendering pauses while the homepage is showing.

## Run locally

```bash
cd restaurant-prototype
python -m http.server 5500        # or: npx serve .
```

Then open http://localhost:5500. Use a local server rather than double-clicking `index.html`. Browsers block photo textures from `file://` pages, so the murals would fall back to placeholder art. The live site works because it's served over https.

After editing JS or CSS, bump `APP_VERSION` and the `styles.css?v=` number in `index.html`, so browsers don't use cached copies.

## Publish an update to GitHub Pages

From the repo root (`d:\metaverse`), after committing:

```bash
git subtree split --prefix restaurant-prototype -b gh-pages
git push origin gh-pages
```

## Files

| File | Purpose |
|---|---|
| `index.html` | Homepage, 3D view controls, loading curtain, script loader |
| `css/styles.css` | All styles |
| `js/main.js` | Homepage ⇄ 3D view controller, Look/Walk, sound, joystick |
| `js/scene.js` | The restaurant: room, furniture, lights, cameras |
| `js/textures.js` | Procedural textures (marble, grass, leather, velvet…) and photo loading |
| `js/people.js` | Waiter and guest avatars |
| `js/food.js` | Dishes on the guests' tables |
| `js/audio.js` | Generated jazz and cafe ambience |
| `js/data.js` | Restaurant name and dish data |
| `assets/photos/` | Storefront photo and the two wall murals |

The photos come from public sources. Get the restaurant's permission before promoting the site widely.
