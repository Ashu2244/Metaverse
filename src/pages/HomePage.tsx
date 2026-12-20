import { Link, useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  Compass,
  MapPin,
  ShoppingBag,
  Sparkles,
  Star,
  Smartphone,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { OUTLET } from "@/data/menu";

type Booking = {
  name: string;
  phone: string;
  guests: number;
  date: string; // yyyy-mm-dd
  time: string; // hh:mm
  note: string;
};

function todayLocal() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function HomePage() {
  const [params] = useSearchParams();
  const bookingRef = useRef<HTMLDivElement | null>(null);
  const gallery = useMemo(
    () => [
      { src: "/images/kitchen-garden-front.png", alt: "Kitchen Garden entrance" },
      { src: "/images/interior-1.png", alt: "Dining interior" },
      { src: "/images/interior-2.png", alt: "Seating and tables" },
      { src: "/images/interior-3.png", alt: "Red seating side" },
    ],
    [],
  );

  const journeys = useMemo(
    () => [
      {
        title: "Order online",
        text: "Build your cart, checkout, or send the order directly on WhatsApp.",
        to: "/menu",
        icon: ShoppingBag,
      },
      {
        title: "Reserve a table",
        text: "Send an instant table request with guest count, date, time, and notes.",
        to: "/?book=1",
        icon: CalendarDays,
      },
      {
        title: "Explore in 3D",
        text: "Walk through the restaurant, meet the waiter, and open the menu from the scene.",
        to: "/explore",
        icon: Compass,
      },
    ],
    [],
  );

  const promises = [
    "Family dining on Ambala-Chandigarh Highway",
    "Full menu ordering with cart and repeat order",
    "WhatsApp order and reservation ready",
    "3D menu and restaurant walkthrough",
  ];

  const [booking, setBooking] = useState<Booking>(() => ({
    name: "",
    phone: "",
    guests: 2,
    date: todayLocal(),
    time: "20:00",
    note: "",
  }));
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const wantsBooking = params.get("book") === "1";
    const table = params.get("table");
    if (table) {
      setBooking((b) => ({
        ...b,
        note: b.note ? b.note : `Preferred table: ${table}`,
      }));
    }
    if (wantsBooking) {
      window.setTimeout(() => {
        bookingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
  }, [params]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    // Client-side demo. Later: send to WhatsApp/API.
  }

  const waText = encodeURIComponent(
    `Hi Kitchen Garden! Table booking:\nName: ${booking.name}\nPhone: ${booking.phone}\nGuests: ${booking.guests}\nDate: ${booking.date}\nTime: ${booking.time}\nNote: ${booking.note || "-"}`,
  );
  const waLink = `https://wa.me/?text=${waText}`;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20 sm:pt-10">
      <section className="animate-fade-up relative overflow-hidden rounded-[2rem] border border-ink/6 bg-hero-shine bg-mesh-gradient px-6 py-10 shadow-card sm:px-10 sm:py-12">
        <div
          className="pointer-events-none absolute -right-16 top-0 h-64 w-64 rounded-full bg-gradient-to-br from-moss/15 to-transparent blur-2xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-20 left-8 h-56 w-56 rounded-full bg-gradient-to-br from-gold/20 to-transparent blur-3xl"
          aria-hidden
        />
        <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-moss/15 bg-moss/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-moss">
              <Sparkles className="h-3.5 w-3.5 text-gold" aria-hidden />
              Premium dining · online order · 3D menu
            </p>
            <h1 className="font-display mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">
              Kitchen Garden,
              <span className="block text-moss">served your way.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-mist">
              Reserve a table, order food to your home, or walk into the restaurant
              through our 3D dining room. A premium customer experience for Kitchen
              Garden Restaurant.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper shadow-card transition hover:brightness-110"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden />
                Order online
              </Link>
              <a
                href="#booking"
                className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 px-5 py-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-white"
              >
                <CalendarDays className="h-4 w-4" aria-hidden />
                Reserve table
              </a>
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-full bg-moss px-5 py-3 text-sm font-semibold text-paper shadow-md shadow-moss/25 transition hover:bg-moss-light"
              >
                <Compass className="h-4 w-4" aria-hidden />
                3D restaurant
              </Link>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-ink/6 bg-white/70 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-mist">Location</p>
                <p className="mt-1 font-semibold text-ink">Dera Bassi highway</p>
              </div>
              <div className="rounded-2xl border border-ink/6 bg-white/70 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-mist">Order flow</p>
                <p className="mt-1 font-semibold text-ink">Cart + WhatsApp</p>
              </div>
              <div className="rounded-2xl border border-ink/6 bg-white/70 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-mist">Experience</p>
                <p className="mt-1 font-semibold text-ink">3D guided menu</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {gallery.slice(0, 4).map((g) => (
                <div
                  key={g.src}
                  className="group relative overflow-hidden rounded-2xl border border-ink/8 bg-white/60 shadow-card"
                >
                  <img
                    src={g.src}
                    alt={g.alt}
                    className="h-40 w-full object-cover transition duration-300 group-hover:scale-[1.03] sm:h-44"
                    loading="lazy"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/25 via-transparent to-transparent" />
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Link
                to="/gallery"
                className="inline-flex items-center gap-2 text-sm font-semibold text-moss hover:text-moss-light"
              >
                View full gallery →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-3">
        {journeys.map((j) => {
          const Icon = j.icon;
          return (
            <Link
              key={j.title}
              to={j.to}
              className="group rounded-3xl border border-ink/8 bg-white/90 p-6 shadow-card transition hover:-translate-y-1 hover:border-moss/20 hover:shadow-card-hover"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-moss/10 text-moss transition group-hover:bg-moss group-hover:text-paper">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <h2 className="font-display mt-5 text-xl font-semibold text-ink">{j.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-mist">{j.text}</p>
              <p className="mt-4 text-sm font-semibold text-moss">Start now →</p>
            </Link>
          );
        })}
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="rounded-3xl border border-ink/8 bg-night p-6 text-white shadow-card sm:p-8 lg:col-span-5">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/65">
            <Star className="h-3.5 w-3.5 text-gold" aria-hidden />
            Why customers choose us
          </p>
          <h2 className="font-display mt-5 text-3xl font-semibold text-white">
            One link for ambience, menu, booking, and delivery.
          </h2>
          <div className="mt-6 grid gap-3">
            {promises.map((p) => (
              <div key={p} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <span className="mt-1 h-2 w-2 rounded-full bg-gold" aria-hidden />
                <p className="text-sm leading-relaxed text-white/78">{p}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl border border-ink/8 bg-white shadow-card lg:col-span-7">
          <img
            src="/images/interior-2.png"
            alt="Kitchen Garden dining ambience"
            className="h-72 w-full object-cover sm:h-full"
          />
        </div>
      </section>

      <section className="mt-14 rounded-3xl border border-moss/15 bg-gradient-to-br from-moss/10 via-white/90 to-gold/10 p-6 shadow-card sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-moss">
              <Smartphone className="h-4 w-4" aria-hidden />
              App-ready experience
            </p>
            <h2 className="font-display mt-4 text-2xl font-semibold text-ink sm:text-3xl">
              Install Kitchen Garden on your phone, repeat orders, and share carts.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist">
              This website is prepared like a lightweight app: fast menu, shareable
              cart links, repeat last order, booking request, and 3D discovery.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <Link to="/menu" className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper shadow-card">
              Open menu
            </Link>
            <Link to="/explore" className="rounded-full bg-moss px-5 py-3 text-sm font-semibold text-paper shadow-md shadow-moss/20">
              Try 3D
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-14 grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <div id="booking" ref={bookingRef} className="rounded-3xl border border-ink/8 bg-white/90 p-6 shadow-card sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-ink">Book a table</h2>
              <span className="inline-flex items-center gap-2 rounded-full bg-moss/10 px-3 py-1 text-xs font-semibold text-moss">
                <CalendarDays className="h-4 w-4" aria-hidden />
                Instant request
              </span>
            </div>
            <p className="mt-2 text-sm text-mist">
              Demo booking form — sends a ready message to WhatsApp. (We can wire a real backend later.)
            </p>

            <form onSubmit={onSubmit} className="mt-6 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-ink">Name</label>
                  <input
                    required
                    value={booking.name}
                    onChange={(e) => setBooking((b) => ({ ...b, name: e.target.value }))}
                    className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-ink">Phone</label>
                  <input
                    required
                    value={booking.phone}
                    onChange={(e) => setBooking((b) => ({ ...b, phone: e.target.value }))}
                    className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-ink">Guests</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={booking.guests}
                    onChange={(e) => setBooking((b) => ({ ...b, guests: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-ink">Date</label>
                  <input
                    type="date"
                    value={booking.date}
                    onChange={(e) => setBooking((b) => ({ ...b, date: e.target.value }))}
                    className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-ink">Time</label>
                  <input
                    type="time"
                    value={booking.time}
                    onChange={(e) => setBooking((b) => ({ ...b, time: e.target.value }))}
                    className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-ink">Note (optional)</label>
                <input
                  value={booking.note}
                  onChange={(e) => setBooking((b) => ({ ...b, note: e.target.value }))}
                  placeholder="Birthday, window seat, kids chair…"
                  className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="rounded-full bg-gradient-to-r from-moss to-moss-light px-6 py-3 text-sm font-semibold text-paper shadow-md shadow-moss/20 transition hover:brightness-105"
                >
                  Create booking request
                </button>
                <a
                  href={waLink}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-ink/10 bg-white/80 px-6 py-3 text-sm font-semibold text-ink shadow-sm hover:bg-white"
                >
                  Send on WhatsApp
                </a>
              </div>

              {submitted ? (
                <div className="rounded-2xl border border-moss/20 bg-moss/5 p-4 text-sm text-moss">
                  Booking request ready. Tap “Send on WhatsApp”.
                </div>
              ) : null}
            </form>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-ink/8 bg-white/90 p-6 shadow-card sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink">Find us</h2>
            <p className="mt-2 text-sm text-mist">
              Add your exact Google Maps link and phone number in the Contact page.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-ink/8 bg-cream/30 p-5">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                  <MapPin className="h-4 w-4 text-clay" aria-hidden />
                  Location
                </p>
                <p className="mt-2 text-sm text-mist">Near your landmark · {OUTLET.city}</p>
                <Link to="/contact" className="mt-3 inline-block text-sm font-semibold text-moss hover:text-moss-light">
                  Open directions →
                </Link>
              </div>
              <div className="rounded-2xl border border-ink/8 bg-cream/30 p-5">
                <p className="text-sm font-semibold text-ink">Order options</p>
                <p className="mt-2 text-sm text-mist">Dine-in · Pickup · Delivery (pilot)</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/menu" className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper">
                    Menu
                  </Link>
                  <Link to="/checkout" className="rounded-full bg-moss px-4 py-2 text-xs font-semibold text-paper">
                    Checkout
                  </Link>
                  <Link to="/explore" className="rounded-full border border-moss px-4 py-2 text-xs font-semibold text-moss">
                    3D
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-6 rounded-2xl border border-ink/8 bg-night/90 p-5 text-white/80">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Next step</p>
              <p className="mt-2 text-sm">
                When you’re ready, we’ll connect: live menu sync, payments, and POS/KDS ticket generation.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

