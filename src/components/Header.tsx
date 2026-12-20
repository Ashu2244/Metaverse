import { Link, useLocation } from "react-router-dom";
import { Compass, Images, Phone, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { useCart } from "@/store/cart";
import { useState } from "react";
import { CartDrawer } from "./CartDrawer";

export function Header() {
  const lineCount = useCart((s) => s.lineCount());
  const [cartOpen, setCartOpen] = useState(false);
  const loc = useLocation();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink/6 bg-paper/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="group flex items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-moss to-moss-light shadow-md shadow-moss/25">
              <UtensilsCrossed className="h-[18px] w-[18px] text-paper" aria-hidden />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
                Kitchen Garden
              </span>
              <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-clay">
                Restaurant app
              </span>
            </span>
          </Link>
          <nav className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition ${
                loc.pathname === "/"
                  ? "bg-ink text-paper shadow-card"
                  : "text-ink/80 hover:bg-ink/5"
              }`}
            >
              <UtensilsCrossed className="h-4 w-4 opacity-80" aria-hidden />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <Link
              to="/menu"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition ${
                loc.pathname === "/menu"
                  ? "bg-ink text-paper shadow-card"
                  : "text-ink/80 hover:bg-ink/5"
              }`}
            >
              <UtensilsCrossed className="h-4 w-4 opacity-80" aria-hidden />
              <span className="hidden sm:inline">Order</span>
            </Link>
            <Link
              to="/explore"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition ${
                loc.pathname === "/explore"
                  ? "bg-moss text-paper shadow-md shadow-moss/20"
                  : "text-moss hover:bg-moss/10"
              }`}
            >
              <Compass className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">3D Concierge</span>
              <span className="sm:hidden">3D</span>
            </Link>
            <Link
              to="/gallery"
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition ${
                loc.pathname === "/gallery"
                  ? "bg-ink text-paper shadow-card"
                  : "text-ink/80 hover:bg-ink/5"
              }`}
            >
              <Images className="h-4 w-4 opacity-80" aria-hidden />
              Gallery
            </Link>
            <Link
              to="/contact"
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition ${
                loc.pathname === "/contact"
                  ? "bg-ink text-paper shadow-card"
                  : "text-ink/80 hover:bg-ink/5"
              }`}
            >
              <Phone className="h-4 w-4 opacity-80" aria-hidden />
              Contact
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-ink to-ink/90 px-4 py-2.5 text-sm font-semibold text-paper shadow-card transition hover:brightness-110"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Order cart</span>
              {lineCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-clay to-amber-700 px-1 text-[10px] font-bold text-paper shadow-sm">
                  {lineCount > 99 ? "99+" : lineCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
