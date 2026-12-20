import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine, MenuItem } from "@/types";

type CartState = {
  lines: Record<string, CartLine>;
  add: (item: MenuItem, priceLabel?: string) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  setFromCompact: (items: { id: string; qty: number; priceLabel?: string; item?: MenuItem }[]) => void;
  exportCompact: () => { id: string; qty: number; priceLabel: string }[];
  clear: () => void;
  lineCount: () => number;
  subtotalInr: () => number;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: {},
      add: (item, priceLabel) =>
        set((s) => {
          const key = priceLabel ? `${item.id}__${priceLabel}` : `${item.id}__${item.prices[0]?.label ?? "Regular"}`;
          const cur = s.lines[key];
          const nextQty = (cur?.qty ?? 0) + 1;
          const picked =
            item.prices.find((p) => p.label === priceLabel) ??
            item.prices[0] ??
            { label: "Regular", priceInr: 0 };
          return {
            lines: {
              ...s.lines,
              [key]: {
                item,
                qty: nextQty,
                priceInr: picked.priceInr,
                priceLabel: picked.label,
              },
            },
          };
        }),
      remove: (id) =>
        set((s) => {
          const { [id]: _, ...rest } = s.lines;
          return { lines: rest };
        }),
      setQty: (id, qty) =>
        set((s) => {
          if (qty <= 0) {
            const { [id]: _, ...rest } = s.lines;
            return { lines: rest };
          }
          const line = s.lines[id];
          if (!line) return s;
          return {
            lines: {
              ...s.lines,
              [id]: { ...line, qty },
            },
          };
        }),
      setFromCompact: (items) =>
        set((s) => {
          const next: Record<string, CartLine> = {};
          for (const it of items) {
            if (!it?.id) continue;
            const qty = Math.max(0, Math.floor(it.qty || 0));
            if (qty <= 0) continue;
            const existing = s.lines[it.id]?.item;
            const item = it.item ?? existing;
            if (!item) continue;
            const picked =
              item.prices.find((p) => p.label === it.priceLabel) ??
              item.prices[0] ??
              { label: "Regular", priceInr: 0 };
            const key = `${item.id}__${picked.label}`;
            next[key] = { item, qty, priceInr: picked.priceInr, priceLabel: picked.label };
          }
          return { lines: next };
        }),
      exportCompact: () =>
        Object.values(get().lines).map((l) => ({ id: l.item.id, qty: l.qty, priceLabel: l.priceLabel })),
      clear: () => set({ lines: {} }),
      lineCount: () =>
        Object.values(get().lines).reduce((n, l) => n + l.qty, 0),
      subtotalInr: () =>
        Object.values(get().lines).reduce(
          (sum, l) => sum + l.priceInr * l.qty,
          0,
        ),
    }),
    { name: "kg-cart" },
  ),
);
