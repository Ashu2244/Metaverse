import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const IMAGES = [
  { src: "/images/kitchen-garden-front.png", alt: "Kitchen Garden entrance" },
  { src: "/images/interior-1.png", alt: "Dining interior" },
  { src: "/images/interior-2.png", alt: "Seating and tables" },
  { src: "/images/interior-3.png", alt: "Red seating side" },
];

export function GalleryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        to="/"
        className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-moss transition hover:text-moss-light"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Home
      </Link>
      <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
        Gallery
      </h1>
      <p className="mt-2 max-w-2xl text-mist">
        A quick look at the vibe — we can add more photos anytime.
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {IMAGES.map((img) => (
          <div
            key={img.src}
            className="group relative overflow-hidden rounded-3xl border border-ink/8 bg-white/80 shadow-card"
          >
            <img
              src={img.src}
              alt={img.alt}
              className="h-64 w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/30 via-transparent to-transparent" />
          </div>
        ))}
      </div>
    </div>
  );
}

