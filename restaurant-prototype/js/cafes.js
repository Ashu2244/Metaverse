/* =============================================================================
 * cafes.js — Indiranagar 3D Food Street · Bengaluru (multi-cafe registry)
 * -----------------------------------------------------------------------------
 * Holds the 5 Indiranagar cafes plus Kitchen Garden (flagship template).
 * Switching cafes updates KG.config, KG.menu, KG.menuById, KG.categories,
 * CSS theme accent variables, and calls KG.scene.applyCafeTheme() when ready.
 * ========================================================================== */
(function () {
  window.KG = window.KG || {};

  // Snapshot original Kitchen Garden menu & config loaded by data.js
  const KG_ORIGINAL_MENU = (KG.menu || []).slice();
  const KG_ORIGINAL_CATEGORIES = (KG.categories || []).slice();
  const KG_ORIGINAL_CONFIG = Object.assign({}, KG.config);

  KG.hub = {
    name: 'Indiranagar 3D Food Street · Bengaluru',
    area: '12th Main & 100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru',
    sharedWallet: true,
    visitBonusCoins: 15,
  };

  function makeCafeDish(cafeId, d, idx) {
    const slug = String(d.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return {
      id: `${cafeId}-${slug}`,
      name: d.name,
      short: d.short || d.name,
      category: d.category,
      sub: d.category,
      price: d.price,
      variants: null,
      unit: d.unit || '',
      veg: !!d.veg,
      spice: d.spice != null ? d.spice : 1,
      prepMins: d.prepMins != null ? d.prepMins : 12,
      emoji: d.emoji || '🍽️',
      tags: [d.category, '3D', idx < 2 ? 'Bestseller' : 'Signature'],
      desc: d.desc || `Signature ${d.category.toLowerCase()} served fresh at our Indiranagar outlet.`,
      hot: d.hot != null ? d.hot : !/coffee|brew|mocktail|lassi|panna|bruschetta|sushi/i.test(d.name),
      has3d: true,
      special: idx < 2,
      image: d.image,
      glbUrl: '',
    };
  }

  KG.cafes = [
    {
      id: 'araku-coffee',
      name: 'ARAKU Coffee',
      shortName: 'ARAKU Coffee',
      area: '12th Main, Indiranagar',
      address: '968, 12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
      category: 'Specialty Coffee & Brunch',
      tagline: 'Specialty Coffee & Brunch · 12th Main, Bengaluru',
      costForTwo: '₹1,200',
      emoji: '☕',
      theme: {
        primary: '#68B5F0',
        accent: '#C9A374',
        wall: '#F6F4EF',
        floor: '#EEECE6',
        bg: '#1c1a17',
        mood: 'warm-cafe',
      },
      layout: {
        boothLeft: 0xc9a374,
        boothRight: 0xe9e1d4,
        boothLabel: 'Cream linen booth',
        plateColor: 0xfaf7f2,
        ceilColor: 0xfaf9f6,
        useLeatherMapForBooths: false,
      },
      lighting: {
        floorRoughness: 0.74,
        floorEnvIntensity: 0.14,
        doorIntensity: 7,
        exposure: 1.04,
      },
      links: {
        website: 'https://www.arakucoffee.in/',
        zomato: 'https://www.zomato.com/bangalore/araku-coffee-1-indiranagar-bangalore',
        swiggy: 'https://www.swiggy.com/search?query=ARAKU+Coffee+Indiranagar',
        dineout: 'https://www.swiggy.com/dineout',
        maps: 'https://maps.google.com/?q=ARAKU+Coffee+12th+Main+Indiranagar+Bengaluru',
      },
      waiterGreeting: "Welcome to ARAKU Coffee! ☕ I'm Arjun — try our Signature Cold Brew, Specialty Pour-Over, or Almond Croissant in 3D.",
      dishes: [
        makeCafeDish('araku-coffee', { name: 'Signature Cold Brew', price: 260, veg: true, category: 'Coffee', emoji: '🧋', hot: false, image: 'assets/dishes/araku-coffee/signature-cold-brew.jpg', desc: 'Slow-steeped Araku Valley single-estate cold brew served crisp over ice.' }, 0),
        makeCafeDish('araku-coffee', { name: 'Specialty Pour-Over', price: 290, veg: true, category: 'Coffee', emoji: '☕', hot: true, image: 'assets/dishes/araku-coffee/specialty-pour-over.jpg', desc: 'Hand-poured single-origin brew highlighting bright floral and cocoa notes.' }, 1),
        makeCafeDish('araku-coffee', { name: 'Craft Coffee Mocktail', price: 320, veg: true, category: 'Beverages', emoji: '🍹', hot: false, image: 'assets/dishes/araku-coffee/craft-coffee-mocktail.jpg', desc: 'Refreshing sparkling espresso tonic with citrus peel.' }, 2),
        makeCafeDish('araku-coffee', { name: 'Almond Croissant', price: 280, veg: true, category: 'Bakes', emoji: '🥐', hot: false, image: 'assets/dishes/araku-coffee/almond-croissant.jpg', desc: 'Flaky butter croissant filled with toasted almond frangipane.' }, 3),
        makeCafeDish('araku-coffee', { name: 'Turkish Eggs', price: 450, veg: false, category: 'Brunch', emoji: '🍳', hot: true, image: 'assets/dishes/araku-coffee/turkish-eggs.jpg', desc: 'Poached eggs over whipped garlicky yoghurt finished with spiced chilli butter.' }, 4),
        makeCafeDish('araku-coffee', { name: 'Panna Cotta', price: 360, veg: true, category: 'Desserts', emoji: '🍮', hot: false, image: 'assets/dishes/araku-coffee/panna-cotta.jpg', desc: 'Silky vanilla-bean panna cotta topped with seasonal compote.' }, 5),
      ],
    },
    {
      id: 'rameshwaram-cafe',
      name: 'The Rameshwaram Cafe',
      shortName: 'Rameshwaram',
      area: '12th Main, Indiranagar',
      address: '12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
      category: 'Iconic South Indian',
      tagline: 'Iconic South Indian · 12th Main, Bengaluru',
      costForTwo: '₹350',
      emoji: '🥞',
      theme: {
        primary: '#D97706',
        accent: '#7C2D12',
        wall: '#F5EFE6',
        floor: '#C2A886',
        bg: '#1c1711',
        mood: 'south-indian-brass',
      },
      layout: {
        boothLeft: 0x7c2d12,
        boothRight: 0xd97706,
        plateColor: 0xfaf7f2,
        ceilColor: 0xf7f2e8,
        useLeatherMapForBooths: false,
      },
      lighting: {
        floorRoughness: 0.32,
        floorEnvIntensity: 0.45,
        doorIntensity: 13,
        exposure: 1.06,
      },
      links: {
        website: 'https://therameshwaramcafe.org/',
        zomato: 'https://www.zomato.com/bangalore/the-rameshwaram-cafe-indiranagar-bangalore',
        swiggy: 'https://www.swiggy.com/search?query=The+Rameshwaram+Cafe+Indiranagar',
        dineout: 'https://www.swiggy.com/dineout',
        maps: 'https://maps.google.com/?q=The+Rameshwaram+Cafe+12th+Main+Indiranagar+Bengaluru',
      },
      waiterGreeting: "Namaskara! Welcome to The Rameshwaram Cafe! 🙏 Hot Ghee Pudi Masala Dosa, Button Idli & authentic Filter Coffee ready in 3D.",
      dishes: [
        makeCafeDish('rameshwaram-cafe', { name: 'Ghee Pudi Masala Dosa', price: 180, veg: true, category: 'Dosa', emoji: '🥞', hot: true, image: 'assets/dishes/rameshwaram-cafe/ghee-pudi-masala-dosa.jpg', desc: 'Crispy golden roast dosa layered with pure ghee, spiced pudi, and potato palya.' }, 0),
        makeCafeDish('rameshwaram-cafe', { name: 'Ghee Pudi Idli', price: 95, veg: true, category: 'Idli & Vada', emoji: '🍥', hot: true, image: 'assets/dishes/rameshwaram-cafe/ghee-pudi-idli.jpg', desc: 'Pillow-soft steamed idlis generously tossed in aromatic gunpowder & ghee.' }, 1),
        makeCafeDish('rameshwaram-cafe', { name: 'Ghee Sambar Button Idli', price: 110, veg: true, category: 'Idli & Vada', emoji: '🥣', hot: true, image: 'assets/dishes/rameshwaram-cafe/ghee-sambar-button-idli.jpg', desc: 'Mini button idlis soaked in hot piping tiffin sambar and pure ghee.' }, 2),
        makeCafeDish('rameshwaram-cafe', { name: 'Vada with Chutney (2 pcs)', short: 'Medu Vada', price: 85, veg: true, category: 'Idli & Vada', emoji: '🍩', hot: true, image: 'assets/dishes/rameshwaram-cafe/vada-with-chutney.jpg', desc: 'Crispy lentil medu vada served with fresh coconut chutney & sambar.' }, 3),
        makeCafeDish('rameshwaram-cafe', { name: 'Ven Pongal', price: 120, veg: true, category: 'Tiffins', emoji: '🍚', hot: true, image: 'assets/dishes/rameshwaram-cafe/ven-pongal.jpg', desc: 'Comforting rice-lentil pongal tempered with black pepper, cashews & ghee.' }, 4),
        makeCafeDish('rameshwaram-cafe', { name: 'South Indian Filter Coffee', short: 'Filter Coffee', price: 55, veg: true, category: 'Beverages', emoji: '☕', hot: true, image: 'assets/dishes/rameshwaram-cafe/south-indian-filter-coffee.jpg', desc: 'Strong frothy brass-davara decoction filter coffee brewed fresh.' }, 5),
      ],
    },
    {
      id: 'tandoori-taal',
      name: 'Tandoori Taal',
      shortName: 'Tandoori Taal',
      area: '12th Main, Indiranagar',
      address: '12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
      category: 'North Indian & Tandoor',
      tagline: 'North Indian & Tandoor · 12th Main, Bengaluru',
      costForTwo: '₹1,050',
      emoji: '🔥',
      theme: {
        primary: '#B45309',
        accent: '#1E3A2F',
        wall: '#3D2B1F',
        floor: '#B68D5C',
        bg: '#17110d',
        mood: 'tandoor-warm',
      },
      layout: {
        boothLeft: 0x1e3a2f,
        boothRight: 0xb45309,
        plateColor: 0xfaf7f2,
        ceilColor: 0x3a261a,
        useLeatherMapForBooths: false,
      },
      lighting: {
        floorRoughness: 0.58,
        floorEnvIntensity: 0.3,
        doorIntensity: 10,
        exposure: 1.02,
      },
      links: {
        zomato: 'https://www.zomato.com/bangalore/tandoori-taal-indiranagar-bangalore',
        swiggy: 'https://www.swiggy.com/search?query=Tandoori+Taal+Indiranagar',
        dineout: 'https://www.swiggy.com/dineout',
        maps: 'https://maps.google.com/?q=Tandoori+Taal+12th+Main+Indiranagar+Bengaluru',
      },
      waiterGreeting: "Sat Sri Akal ji! Welcome to Tandoori Taal! 🔥 Try our smoky Paneer Tikka, Dhaba Dal Makhani & stuffed Kulcha right on your plate.",
      dishes: [
        makeCafeDish('tandoori-taal', { name: 'Paneer Tikka', price: 320, veg: true, category: 'Tandoor', emoji: '🍢', hot: true, image: 'assets/dishes/tandoori-taal/paneer-tikka.jpg', desc: 'Char-grilled cottage cheese marinated in spiced curd with mint chutney.' }, 0),
        makeCafeDish('tandoori-taal', { name: 'Aloo Stuffed Kulcha', price: 120, veg: true, category: 'Breads', emoji: '🫓', hot: true, image: 'assets/dishes/tandoori-taal/aloo-stuffed-kulcha.jpg', desc: 'Crispy tandoori kulcha stuffed with spiced potato & butter.' }, 1),
        makeCafeDish('tandoori-taal', { name: 'Dhaba Dal Makhani', price: 340, veg: true, category: 'Mains', emoji: '🍲', hot: true, image: 'assets/dishes/tandoori-taal/dhaba-dal-makhani.jpg', desc: 'Slow-simmered black lentils finished with cream and smoky butter tadka.' }, 2),
        makeCafeDish('tandoori-taal', { name: 'Tandoori Chicken', price: 420, veg: false, category: 'Tandoor', emoji: '🍗', hot: true, image: 'assets/dishes/tandoori-taal/tandoori-chicken.jpg', desc: 'Classic whole-spiced chicken roasted in our glowing clay tandoor.' }, 3),
        makeCafeDish('tandoori-taal', { name: 'Butter Garlic Naan', price: 95, veg: true, category: 'Breads', emoji: '🫓', hot: true, image: 'assets/dishes/tandoori-taal/butter-garlic-naan.jpg', desc: 'Soft clay-oven naan brushed with roasted garlic butter & coriander.' }, 4),
        makeCafeDish('tandoori-taal', { name: 'Punjabi Lassi', price: 130, veg: true, category: 'Beverages', emoji: '🥛', hot: false, image: 'assets/dishes/tandoori-taal/punjabi-lassi.jpg', desc: 'Thick, chilled Patiala-style sweet yoghurt lassi.' }, 5),
      ],
    },
    {
      id: 'the-fatty-bao',
      name: 'The Fatty Bao',
      shortName: 'Fatty Bao',
      area: '12th Main, Indiranagar',
      address: '12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
      category: 'Pan-Asian & Ramen Bistro',
      tagline: 'Pan-Asian & Ramen Bistro · 12th Main, Bengaluru',
      costForTwo: '₹2,300',
      emoji: '🍜',
      theme: {
        primary: '#E11D48',
        accent: '#18181B',
        wall: '#27272A',
        floor: '#52525B',
        bg: '#120f12',
        mood: 'asian-bistro',
      },
      layout: {
        boothLeft: 0x222026,
        boothRight: 0x8f1d38,
        plateColor: 0x242428,
        ceilColor: 0x181619,
        useLeatherMapForBooths: false,
      },
      lighting: {
        floorRoughness: 0.46,
        floorEnvIntensity: 0.35,
        doorIntensity: 8,
        exposure: 1.0,
      },
      links: {
        zomato: 'https://www.zomato.com/bangalore/the-fatty-bao-indiranagar-bangalore',
        swiggy: 'https://www.swiggy.com/search?query=The+Fatty+Bao+Indiranagar',
        dineout: 'https://www.swiggy.com/dineout',
        maps: 'https://maps.google.com/?q=The+Fatty+Bao+12th+Main+Indiranagar+Bengaluru',
      },
      waiterGreeting: "Konichiwa! Welcome to The Fatty Bao! 🏮 Preview our fluffy Char Siu Bao, Mushroom Ramen & Tempura Prawn Sushi Roll in 3D.",
      dishes: [
        makeCafeDish('the-fatty-bao', { name: 'Char Siu Bao', price: 495, veg: false, category: 'Baos', emoji: '🥟', hot: true, image: 'assets/dishes/the-fatty-bao/char-siu-bao.jpg', desc: 'Steamed pillowy bao filled with sweet-savoury BBQ glazed char siu.' }, 0),
        makeCafeDish('the-fatty-bao', { name: 'Edamame & Tofu Dim Sum', short: 'Edamame Dim Sum', price: 425, veg: true, category: 'Dim Sum', emoji: '🥟', hot: true, image: 'assets/dishes/the-fatty-bao/edamame-tofu-dim-sum.jpg', desc: 'Delicate crystal dumplings packed with truffle-hinted edamame & tofu.' }, 1),
        makeCafeDish('the-fatty-bao', { name: 'Tempura Prawn Sushi Roll', short: 'Tempura Prawn Roll', price: 595, veg: false, category: 'Sushi', emoji: '🍣', hot: false, image: 'assets/dishes/the-fatty-bao/tempura-prawn-sushi-roll.jpg', desc: 'Crispy tempura prawn wrapped in seasoned sushi rice & spicy mayo.' }, 2),
        makeCafeDish('the-fatty-bao', { name: 'Mushroom Ramen Bowl', short: 'Mushroom Ramen', price: 545, veg: true, category: 'Ramen', emoji: '🍜', hot: true, image: 'assets/dishes/the-fatty-bao/mushroom-ramen-bowl.jpg', desc: 'Rich umami shiitake broth with springy ramen noodles & charred greens.' }, 3),
        makeCafeDish('the-fatty-bao', { name: 'Asparagus Cream Cheese Roll', short: 'Asparagus Roll', price: 495, veg: true, category: 'Sushi', emoji: '🍣', hot: false, image: 'assets/dishes/the-fatty-bao/asparagus-cream-cheese-roll.jpg', desc: 'Crisp asparagus tempura rolled with velvety cream cheese & sesame.' }, 4),
      ],
    },
    {
      id: 'toit-brewpub',
      name: 'Toit Brewpub',
      shortName: 'Toit Brewpub',
      area: '100 Feet Rd, Indiranagar',
      address: '298, 100 Feet Rd, Indiranagar, Bengaluru',
      category: 'Craft Brewery & Wood-Fired Pizza',
      tagline: 'Craft Brewery & Pizza · 100 Feet Rd, Bengaluru',
      costForTwo: '₹2,100',
      emoji: '🍕',
      theme: {
        primary: '#F59E0B',
        accent: '#292524',
        wall: '#573B26',
        floor: '#785A3C',
        bg: '#16110c',
        mood: 'brick-brewpub',
      },
      layout: {
        boothLeft: 0x292524,
        boothRight: 0x8a5212,
        plateColor: 0xfaf7f2,
        ceilColor: 0x261d17,
        useLeatherMapForBooths: false,
      },
      lighting: {
        floorRoughness: 0.56,
        floorEnvIntensity: 0.32,
        doorIntensity: 9,
        exposure: 1.02,
      },
      links: {
        website: 'https://toit.in/',
        zomato: 'https://www.zomato.com/bangalore/toit-indiranagar-bangalore',
        swiggy: 'https://www.swiggy.com/search?query=Toit+Indiranagar',
        dineout: 'https://www.swiggy.com/dineout',
        maps: 'https://maps.google.com/?q=Toit+Brewpub+100+Feet+Rd+Indiranagar+Bengaluru',
      },
      waiterGreeting: "Cheers & welcome to Toit Brewpub! 🍺 Check out our Wood-Fired Pizza, Special Wings & Basmati Blonde Craft Brew in 3D.",
      dishes: [
        makeCafeDish('toit-brewpub', { name: 'Toit Full House Wood-Fired Pizza', short: 'Wood-Fired Pizza', price: 590, veg: false, category: 'Pizza', emoji: '🍕', hot: true, image: 'assets/dishes/toit-brewpub/toit-wood-fired-pizza.jpg', desc: 'Hand-stretched sourdough pizza blistered in our brick wood-fired oven.' }, 0),
        makeCafeDish('toit-brewpub', { name: 'Beetroot & Goat Cheese Bruschetta', short: 'Goat Cheese Bruschetta', price: 320, veg: true, category: 'Appetizers', emoji: '🥖', hot: false, image: 'assets/dishes/toit-brewpub/beetroot-goat-cheese-bruschetta.jpg', desc: 'Toasted artisan baguette topped with roasted beetroot & creamy goat cheese.' }, 1),
        makeCafeDish('toit-brewpub', { name: 'Pita Platter with Hummus', short: 'Pita & Hummus', price: 480, veg: true, category: 'Appetizers', emoji: '🫓', hot: false, image: 'assets/dishes/toit-brewpub/pita-platter-hummus.jpg', desc: 'Warm pita bread served with silky olive-oil hummus & house dips.' }, 2),
        makeCafeDish('toit-brewpub', { name: 'Toit Special Wings', price: 440, veg: false, category: 'Appetizers', emoji: '🍗', hot: true, image: 'assets/dishes/toit-brewpub/toit-special-wings.jpg', desc: 'Glazed, smoky-spicy pub wings served fresh with cool dip.' }, 3),
        makeCafeDish('toit-brewpub', { name: 'Basmati Blonde Craft Brew', short: 'Basmati Blonde', price: 350, veg: true, category: 'Craft Brews', emoji: '🍺', hot: false, image: 'assets/dishes/toit-brewpub/basmati-blonde-craft-brew.jpg', desc: 'Signature crisp craft blonde ale brewed locally with aromatic basmati rice.' }, 4),
      ],
    },
    {
      id: 'kitchen-garden',
      name: 'Kitchen Garden',
      shortName: 'Kitchen Garden',
      area: 'Dera Bassi, Mohali (Flagship)',
      address: KG_ORIGINAL_CONFIG.address,
      category: 'Cafe & Kitchen (302 Dishes)',
      tagline: KG_ORIGINAL_CONFIG.tagline,
      costForTwo: '₹700',
      emoji: '🌿',
      theme: {
        primary: '#f6c65b',
        accent: '#7fd38b',
        wall: '#b9b9b6',
        floor: '#dedcd5',
        bg: '#14110d',
        mood: 'kitchen-garden',
      },
      layout: {
        boothLeft: 0x2a1d17,
        boothRight: 0x2a1d17,
        boothLabel: 'Espresso leather booth',
        plateColor: 0x1e1e22,
        ceilColor: 0xffffff,
        useLeatherMapForBooths: true,
      },
      lighting: {
        floorRoughness: 0.68,
        floorEnvIntensity: 0.22,
        doorIntensity: 10,
        exposure: 1.04,
      },
      links: {
        zomato: KG_ORIGINAL_CONFIG.zomatoUrl,
        swiggy: KG_ORIGINAL_CONFIG.swiggyUrl,
        dineout: KG_ORIGINAL_CONFIG.dineoutUrl,
        maps: 'https://maps.google.com/?q=Kitchen+Garden+Ambala+Chandigarh+Highway',
      },
      waiterGreeting: "Namaste! 🙏 I'm Arjun, your waiter. I know all 302 dishes on the Kitchen Garden menu — ask for prices, Half/Full options, or tap a glowing table to preview 3D dishes.",
      dishes: KG_ORIGINAL_MENU,
      categories: KG_ORIGINAL_CATEGORIES,
    },
  ];

  KG.cafeById = Object.fromEntries(KG.cafes.map((c) => [c.id, c]));

  KG.activeCafeId = (() => {
    try {
      const saved = localStorage.getItem('kg-active-cafe');
      return saved && KG.cafeById[saved] ? saved : 'kitchen-garden';
    } catch (e) {
      return 'kitchen-garden';
    }
  })();

  KG.getActiveCafe = () => KG.cafeById[KG.activeCafeId] || KG.cafes[KG.cafes.length - 1];

  /** Apply a cafe's data, branding, theme, and links cleanly across the app. */
  KG.setActiveCafe = function (id) {
    const cafe = KG.cafeById[id];
    if (!cafe) return null;
    KG.activeCafeId = cafe.id;
    try { localStorage.setItem('kg-active-cafe', cafe.id); } catch (e) { /* private mode */ }

    KG.config.restaurantName = cafe.name;
    KG.config.tagline = cafe.tagline;
    KG.config.address = cafe.address;
    KG.config.zomatoUrl = cafe.links.zomato || '';
    KG.config.swiggyUrl = cafe.links.swiggy || '';
    KG.config.dineoutUrl = cafe.links.dineout || '';
    KG.config.mapsUrl = cafe.links.maps || '';

    // Swap active menu + categories cleanly
    KG.menu = cafe.dishes;
    KG.menuById = Object.fromEntries(KG.menu.map((d) => [d.id, d]));
    KG.categories = cafe.categories || Array.from(new Set(cafe.dishes.map((d) => d.category)));

    // Apply CSS theme accent color smoothly
    if (document.documentElement) {
      document.documentElement.style.setProperty('--gold', cafe.theme.primary || '#f6c65b');
    }

    // Update top-left button text & #stage aria-label dynamically per cafe
    const backName = document.querySelector('#home-btn .back-name');
    if (backName) backName.textContent = 'All Cafes';
    const stageEl = document.getElementById('stage');
    if (stageEl) stageEl.setAttribute('aria-label', `3D view of ${cafe.name}`);

    // Update 3D room architectural interior + props if scene is already initialized
    if (KG.scene && KG.scene.applyCafeTheme) {
      KG.scene.applyCafeTheme(cafe.theme, cafe.id);
    }

    // Update the Live Kitchen / Wall TV KDS screen with this cafe's name & menu
    if (KG.kitchen && KG.kitchen.setCafe) {
      KG.kitchen.setCafe(cafe);
    }

    // Refresh UI overlays (menu, cart, partner links, waiter)
    if (KG.waiter && KG.waiter.refresh) {
      KG.waiter.refresh();
    }
    if (KG.ui && KG.ui.onCafeChanged) {
      KG.ui.onCafeChanged(cafe);
    }

    return cafe;
  };
})();
