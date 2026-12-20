import { X } from "lucide-react";
import type { MenuItem } from "@/types";
import { useMemo } from "react";

// Remote reference photos (Unsplash). Swap URLs anytime.
const PHOTO = {
  shakeChocoCookies:
    "https://images.unsplash.com/photo-1761637592257-3c5911ae5a3a?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  mangoDrink:
    "https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  mojitoGreen:
    "https://images.unsplash.com/photo-1634496064950-02f043806b09?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  masalaChai:
    "https://images.unsplash.com/photo-1619581073186-5b4ae1b0caad?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  coffee:
    "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  butterChicken:
    "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  chineseRice:
    "https://images.unsplash.com/photo-1603133872878-684f208fb84b?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  biryani:
    "https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
  naan:
    "https://images.unsplash.com/photo-1683533761804-5fc12be0f684?fm=jpg&q=70&w=1600&auto=format&fit=crop&ixlib=rb-4.1.0",
} as const;

function photoUrlForItem(item: MenuItem): string {
  const n = item.name.toLowerCase();
  const cat = item.category.toLowerCase();

  if (item.kind === "drink") {
    if (cat.includes("mojito") || n.includes("mojito") || n.includes("sprite mint")) return PHOTO.mojitoGreen;
    if (n.includes("tea") || n.includes("chai") || n.includes("jaljeera") || n.includes("lassi")) return PHOTO.masalaChai;
    if (n.includes("coffee")) return PHOTO.coffee;

    if (n.includes("mango")) return PHOTO.mangoDrink;
    if (
      n.includes("oreo") ||
      n.includes("kit") ||
      n.includes("chocolate") ||
      n.includes("butterscotch") ||
      n.includes("dry fruit")
    ) {
      return PHOTO.shakeChocoCookies;
    }

    return PHOTO.shakeChocoCookies;
  }

  if (cat.includes("chinese") || n.includes("noodle") || n.includes("fried rice") || n.includes("manchurian")) {
    return PHOTO.chineseRice;
  }
  if (cat.includes("biryani") || n.includes("biryani")) return PHOTO.biryani;
  if (cat.includes("roti") || cat.includes("naan") || n.includes("roti") || n.includes("naan") || n.includes("paratha")) {
    return PHOTO.naan;
  }

  return PHOTO.butterChicken;
}

export function DishPreviewModal({
  open,
  item,
  onClose,
}: {
  open: boolean;
  item: MenuItem | null;
  onClose: () => void;
}) {
  const src = useMemo(() => (item ? photoUrlForItem(item) : ""), [item]);

  if (!open || !item) return null;

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-night/55 backdrop-blur-sm"
        aria-label="Close preview"
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-white/10 bg-black shadow-2xl">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 z-10 rounded-full border border-white/15 bg-black/40 p-2 text-white/90 backdrop-blur-md hover:bg-black/55"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="aspect-[16/9] w-full bg-black">
            <img
              src={src}
              alt={item.name}
              className="h-full w-full object-contain"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </div>
    </>
  );
}
