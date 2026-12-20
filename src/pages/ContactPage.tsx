import { Link } from "react-router-dom";
import { ArrowLeft, MapPin, Phone, MessageCircle } from "lucide-react";
import { OUTLET } from "@/data/menu";

export function ContactPage() {
  const phone = "+91 00000 00000";
  const maps = "https://maps.google.com";
  const wa = "https://wa.me/";
  const address = "Dera Bassi, Mohali — Ambala–Chandigarh Highway";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        to="/"
        className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-moss transition hover:text-moss-light"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Home
      </Link>
      <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
        Contact
      </h1>
      <p className="mt-2 text-mist">
        {OUTLET.name} · {OUTLET.city}
      </p>
      <p className="mt-2 text-sm text-mist">{address}</p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        <a
          href={`tel:${phone}`}
          className="rounded-3xl border border-ink/8 bg-white/90 p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <Phone className="h-4 w-4 text-clay" aria-hidden />
            Call
          </p>
          <p className="mt-3 font-display text-xl font-semibold text-ink">{phone}</p>
          <p className="mt-1 text-sm text-mist">Tap to dial on mobile.</p>
        </a>

        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="rounded-3xl border border-ink/8 bg-white/90 p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <MessageCircle className="h-4 w-4 text-moss" aria-hidden />
            WhatsApp
          </p>
          <p className="mt-3 font-display text-xl font-semibold text-ink">Chat for bookings</p>
          <p className="mt-1 text-sm text-mist">We’ll confirm quickly.</p>
        </a>

        <a
          href={maps}
          target="_blank"
          rel="noreferrer"
          className="sm:col-span-2 rounded-3xl border border-ink/8 bg-gradient-to-br from-cream/70 to-white/90 p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <MapPin className="h-4 w-4 text-clay" aria-hidden />
            Directions
          </p>
          <p className="mt-3 text-sm text-mist">
            Paste your Google Maps link in `src/pages/ContactPage.tsx`.
          </p>
          <p className="mt-2 text-sm font-semibold text-moss">Open maps →</p>
        </a>
      </div>
    </div>
  );
}

