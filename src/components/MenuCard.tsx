import { Image as ImageIcon, Leaf, Flame, Plus } from "lucide-react";
import type { MenuItem } from "@/types";
import { useCart } from "@/store/cart";
import { useMemo, useState } from "react";
import { DishPreviewModal } from "./DishPreviewModal";

type Props = {
  item: MenuItem;
};

export function MenuCard({ item }: Props) {
  const add = useCart((s) => s.add);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pick, setPick] = useState(item.prices[0]?.label ?? "Regular");
  const pickedPrice = useMemo(() => {
    return item.prices.find((p) => p.label === pick) ?? item.prices[0] ?? { label: "Regular", priceInr: 0 };
  }, [item.prices, pick]);

  return (
    <>
      <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink/8 bg-white/85 shadow-card transition duration-300 hover:-translate-y-1 hover:border-moss/20 hover:shadow-card-hover">
      <div
        className={`relative aspect-[4/3] overflow-hidden bg-gradient-to-br ${item.imageGradient}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.35),transparent_55%)] opacity-80 transition group-hover:opacity-100"
          aria-hidden
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {item.veg && (
            <span className="inline-flex items-center gap-0.5 rounded-full border border-white/40 bg-white/95 px-2.5 py-1 text-xs font-semibold text-moss shadow-sm backdrop-blur-sm">
              <Leaf className="h-3 w-3" aria-hidden />
              Veg
            </span>
          )}
          {!item.veg && (
            <span className="rounded-full border border-white/40 bg-white/95 px-2.5 py-1 text-xs font-semibold text-clay shadow-sm backdrop-blur-sm">
              Non-veg
            </span>
          )}
          {item.spicy && (
            <span className="inline-flex items-center gap-0.5 rounded-full border border-white/40 bg-white/95 px-2.5 py-1 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur-sm">
              <Flame className="h-3 w-3" aria-hidden />
              Spicy
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold leading-snug text-ink">{item.name}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-mist">{item.description}</p>
        {item.prices.length > 1 ? (
          <div className="mt-4">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-mist">
              Choose size / portion
            </label>
            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="mt-1 w-full rounded-xl border border-ink/10 bg-cream/30 px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
            >
              {item.prices.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} — ₹{p.priceInr}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-ink/6 pt-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-mist">Price</p>
            <p className="font-display text-xl font-semibold tabular-nums text-ink">
              ₹{pickedPrice.priceInr}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 px-4 py-2.5 text-sm font-semibold text-ink shadow-sm transition hover:bg-white"
            >
              <ImageIcon className="h-4 w-4" aria-hidden />
              View
            </button>
            <button
              type="button"
              onClick={() => add(item, pickedPrice.label)}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-ink to-ink/90 px-5 py-2.5 text-sm font-semibold text-paper shadow-md transition hover:brightness-110 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add to cart
            </button>
          </div>
        </div>
      </div>
      </article>
      <DishPreviewModal open={previewOpen} item={item} onClose={() => setPreviewOpen(false)} />
    </>
  );
}
