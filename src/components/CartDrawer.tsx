import { Link } from "react-router-dom";
import { Minus, Plus, Share2, Trash2, X, ShoppingBag } from "lucide-react";
import { useCart } from "@/store/cart";
import { OUTLET } from "@/data/menu";

const DELIVERY_INR = 40;
const WHATSAPP_NUMBER = ""; // optional: e.g. "919999999999" (no +)

type Props = {
  open: boolean;
  onClose: () => void;
};

function buildWhatsAppOrderText(args: {
  outletName: string;
  lines: { name: string; qty: number; lineTotal: number }[];
  subtotal: number;
  deliveryInr: number;
  total: number;
}) {
  const { outletName, lines, subtotal, deliveryInr, total } = args;
  const items = lines.map((l) => `- ${l.qty}× ${l.name} (₹${l.lineTotal})`).join("\n");
  return (
    `Hi ${outletName}! I want to order:\n` +
    `${items}\n\n` +
    `Subtotal: ₹${subtotal}\nDelivery: ₹${deliveryInr}\nTotal: ₹${total}\n\n` +
    `Name:\nPhone:\nAddress:\nNotes:`
  );
}

export function CartDrawer({ open, onClose }: Props) {
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const subtotal = useCart((s) => s.subtotalInr());
  const exportCompact = useCart((s) => s.exportCompact);

  const lineEntries = Object.entries(lines);
  const lineList = lineEntries.map(([, line]) => line);
  const total =
    lineList.length === 0 ? 0 : subtotal + (subtotal > 0 ? DELIVERY_INR : 0);

  const waLines = lineList.map((l) => ({
    name: l.priceLabel === "Regular" ? l.item.name : `${l.item.name} (${l.priceLabel})`,
    qty: l.qty,
    lineTotal: l.priceInr * l.qty,
  }));
  const waText = encodeURIComponent(
    buildWhatsAppOrderText({
      outletName: OUTLET.name,
      lines: waLines,
      subtotal,
      deliveryInr: DELIVERY_INR,
      total,
    }),
  );
  const waHref = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`
    : `https://wa.me/?text=${waText}`;

  async function onShareCart() {
    const compact = exportCompact();
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    const url = `${window.location.origin}/menu?cart=${encodeURIComponent(encoded)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // fallback
      prompt("Copy this link", url);
    }
  }

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-50 bg-night/50 backdrop-blur-[2px] transition-opacity"
        aria-label="Close cart"
        onClick={onClose}
      />
      <aside
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-ink/8 bg-paper shadow-2xl shadow-night/20"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
      >
        <div className="relative overflow-hidden border-b border-ink/8 bg-gradient-to-br from-moss via-moss to-moss-light px-5 py-5 text-paper">
          <div
            className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl"
            aria-hidden
          />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
                Kitchen Garden order
              </p>
              <h2 id="cart-title" className="font-display mt-1 text-xl font-semibold">
                Your cart
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/10 p-2 text-paper transition hover:bg-white/20"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {lineList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-ink/10 bg-cream/80 text-mist">
                <ShoppingBag className="h-8 w-8" strokeWidth={1.25} aria-hidden />
              </div>
              <p className="font-medium text-ink">Cart is empty</p>
              <p className="mt-1 max-w-[240px] text-sm text-mist">
                Add dishes from the menu — delivery and WhatsApp order options appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {lineEntries.map(([lineKey, { item, qty, priceInr, priceLabel }]) => (
                <li
                  key={lineKey}
                  className="flex gap-3 rounded-2xl border border-ink/8 bg-white/90 p-3 shadow-sm"
                >
                  <div
                    className={`h-16 w-16 shrink-0 rounded-xl bg-gradient-to-br shadow-inner ${item.imageGradient}`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold leading-snug text-ink">{item.name}</p>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                        ₹{priceInr * qty}
                      </p>
                    </div>
                    <p className="text-xs text-mist">
                      ₹{priceInr}
                      {priceLabel !== "Regular" ? ` (${priceLabel})` : ""} × {qty}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQty(lineKey, qty - 1)}
                        className="rounded-lg border border-ink/12 bg-cream/50 p-1.5 text-ink transition hover:bg-cream"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-[2rem] text-center text-sm font-semibold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(lineKey, qty + 1)}
                        className="rounded-lg border border-ink/12 bg-cream/50 p-1.5 text-ink transition hover:bg-cream"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(lineKey)}
                        className="ml-auto rounded-lg p-2 text-clay transition hover:bg-clay/10"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lineList.length > 0 && (
          <div className="border-t border-ink/8 bg-cream/40 px-5 py-5 backdrop-blur-sm">
            <div className="mb-2 flex justify-between text-sm text-mist">
              <span>Subtotal</span>
              <span className="tabular-nums text-ink">₹{subtotal}</span>
            </div>
            <div className="mb-4 flex justify-between text-sm text-mist">
              <span>Delivery estimate</span>
              <span className="tabular-nums text-ink">₹{DELIVERY_INR}</span>
            </div>
            <div className="mb-5 flex justify-between border-t border-ink/8 pt-4 font-display text-lg font-semibold text-ink">
              <span>Total</span>
              <span className="tabular-nums">₹{total}</span>
            </div>
            <div className="mb-3 flex gap-2">
              <button
                type="button"
                onClick={onShareCart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-ink/10 bg-white/80 py-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-white"
              >
                <Share2 className="h-4 w-4" aria-hidden />
                Share cart
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex flex-1 items-center justify-center rounded-full bg-ink py-3 text-sm font-semibold text-paper shadow-card transition hover:brightness-110"
              >
                Send on WhatsApp
              </a>
            </div>
            <Link
              to="/checkout"
              onClick={onClose}
              className="block w-full rounded-full bg-gradient-to-r from-moss to-moss-light py-3.5 text-center text-sm font-semibold text-paper shadow-md shadow-moss/25 transition hover:brightness-105"
            >
              Checkout order
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
