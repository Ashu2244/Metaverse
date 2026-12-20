import { MENU, OUTLET, CATEGORY_ORDER, CATEGORY_LABEL } from "@/data/menu";
import { MenuCard } from "@/components/MenuCard";
import type { MenuItem } from "@/types";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Compass, RotateCcw, Share2, ShoppingBag, Sparkles } from "lucide-react";
import { useCart } from "@/store/cart";

export function MenuPage() {
  const [cat, setCat] = useState<MenuItem["category"] | "all">("all");
  const [vegOnly, setVegOnly] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const setFromCompact = useCart((s) => s.setFromCompact);
  const exportCompact = useCart((s) => s.exportCompact);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cartParam = params.get("cart");
    if (!cartParam) return;
    try {
      const json = decodeURIComponent(escape(atob(cartParam)));
      const compact = JSON.parse(json) as { id: string; qty: number; priceLabel?: string }[];
      // hydrate with known menu items
      const withItems = compact.map((c) => ({
        id: c.id,
        qty: c.qty,
        priceLabel: c.priceLabel,
        item: MENU.find((m) => m.id === c.id),
      }));
      setFromCompact(withItems);
      params.delete("cart");
      window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    } catch {
      // ignore
    }
  }, [setFromCompact]);

  function onRepeatLast() {
    try {
      const raw = localStorage.getItem("kg-last-order");
      if (!raw) return;
      const compact = JSON.parse(raw) as { id: string; qty: number; priceLabel?: string }[];
      const withItems = compact.map((c) => ({
        id: c.id,
        qty: c.qty,
        priceLabel: c.priceLabel,
        item: MENU.find((m) => m.id === c.id),
      }));
      setFromCompact(withItems);
    } catch {
      // ignore
    }
  }

  async function onShareCart() {
    const compact = exportCompact();
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    const url = `${window.location.origin}/menu?cart=${encodeURIComponent(encoded)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      prompt("Copy this link", url);
    }
  }

  const grouped = useMemo(() => {
    const byCat = CATEGORY_ORDER.map((c) => ({
      key: c,
      label: CATEGORY_LABEL[c],
      items: MENU.filter((m) => m.category === c),
    }));
    return byCat;
  }, []);

  const filteredMenu = useMemo(() => {
    return MENU.filter((m) => {
      if (vegOnly && !m.veg) return false;
      if (spicyOnly && !m.spicy) return false;
      if (cat !== "all" && m.category !== cat) return false;
      return true;
    });
  }, [cat, vegOnly, spicyOnly]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-10">
      <section className="animate-fade-up relative overflow-hidden rounded-3xl border border-ink/6 bg-hero-shine bg-mesh-gradient px-6 py-10 shadow-card sm:px-10 sm:py-12">
        <div
          className="pointer-events-none absolute -right-16 top-0 h-64 w-64 rounded-full bg-gradient-to-br from-moss/15 to-transparent blur-2xl"
          aria-hidden
        />
        <div className="relative max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-moss/15 bg-moss/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-moss">
            <Sparkles className="h-3.5 w-3.5 text-gold" aria-hidden />
            {OUTLET.name}
          </p>
          <h1 className="font-display mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">
            Order Kitchen Garden.
            <span className="block text-moss">Delivered to your home.</span>
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-mist">
            Pick your favorites, choose variants, add to cart, then checkout or send
            the full order on WhatsApp. Dine-in and table reservation are one tap away.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#menu-list"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper shadow-card transition hover:brightness-110"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden />
              Start order
            </a>
            <a
              href="/?book=1"
              className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/75 px-5 py-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-white"
            >
              <CalendarDays className="h-4 w-4" aria-hidden />
              Reserve table
            </a>
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 rounded-full bg-moss px-5 py-3 text-sm font-semibold text-paper shadow-md shadow-moss/25 transition hover:bg-moss-light"
            >
              <Compass className="h-4 w-4" aria-hidden />
              3D menu experience
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRepeatLast}
              className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-4 py-2 text-xs font-semibold text-ink shadow-sm transition hover:bg-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Repeat last order
            </button>
            <button
              type="button"
              onClick={onShareCart}
              className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-4 py-2 text-xs font-semibold text-ink shadow-sm transition hover:bg-white"
            >
              <Share2 className="h-4 w-4" aria-hidden />
              Share cart link
            </button>
          </div>
        </div>
      </section>

      <div className="mt-14 flex flex-wrap items-end justify-between gap-4">
        <h2 id="menu-list" className="font-display text-2xl font-semibold text-ink">Menu</h2>
        <p className="text-sm text-mist">Prices in ₹ · add items to cart for delivery or dine-in planning</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCat("all")}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
            cat === "all"
              ? "bg-ink text-paper shadow-card"
              : "border border-ink/10 bg-white/70 text-ink shadow-sm hover:border-moss/25 hover:bg-white"
          }`}
        >
          All
        </button>
        {CATEGORY_ORDER.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
              cat === c
                ? "bg-ink text-paper shadow-card"
                : "border border-ink/10 bg-white/70 text-ink shadow-sm hover:border-moss/25 hover:bg-white"
            }`}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
        <span className="mx-2 hidden h-6 w-px bg-ink/10 sm:inline" aria-hidden />
        <button
          type="button"
          onClick={() => setVegOnly((v) => !v)}
          className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-all ${
            vegOnly
              ? "bg-moss text-paper shadow-card"
              : "border border-ink/10 bg-white/70 text-ink shadow-sm hover:border-moss/25 hover:bg-white"
          }`}
        >
          Veg only
        </button>
        <button
          type="button"
          onClick={() => setSpicyOnly((v) => !v)}
          className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-all ${
            spicyOnly
              ? "bg-clay text-paper shadow-card"
              : "border border-ink/10 bg-white/70 text-ink shadow-sm hover:border-moss/25 hover:bg-white"
          }`}
        >
          Spicy
        </button>
      </div>

      {cat === "all" && !vegOnly && !spicyOnly ? (
        <div className="mt-12 space-y-14">
          {grouped.map((g) => {
            const items = g.items;
            return (
              items.length > 0 && (
                <section key={g.key}>
                  <div className="mb-6 flex items-center gap-3">
                    <span className="h-px flex-1 max-w-[3rem] bg-gradient-to-r from-moss/40 to-transparent" />
                    <h3 className="font-display text-xl font-semibold text-ink">{g.label}</h3>
                    <span className="h-px flex-1 bg-gradient-to-l from-moss/20 to-transparent" />
                  </div>
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((item) => (
                      <MenuCard key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              )
            );
          })}
        </div>
      ) : (
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMenu.map((item) => (
            <MenuCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
