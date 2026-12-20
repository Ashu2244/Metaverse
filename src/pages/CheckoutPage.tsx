import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useCart } from "@/store/cart";
import type { CheckoutPayload, CartLine } from "@/types";
import { OUTLET } from "@/data/menu";

const DELIVERY_INR = 40;

export function CheckoutPage() {
  const navigate = useNavigate();
  const lines = useCart((s) => s.lines);
  const subtotal = useCart((s) => s.subtotalInr());
  const clear = useCart((s) => s.clear);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState<string>(OUTLET.city);
  const [pin, setPin] = useState("");
  const [notes, setNotes] = useState("");

  const lineList: CartLine[] = Object.values(lines);
  const total =
    lineList.length === 0 ? 0 : subtotal + (subtotal > 0 ? DELIVERY_INR : 0);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (lineList.length === 0) return;

    const payload: CheckoutPayload = {
      customerName: customerName.trim(),
      phone: phone.trim(),
      addressLine: addressLine.trim(),
      city: city.trim(),
      pin: pin.trim(),
      notes: notes.trim(),
    };

    const orderId = `MR-${Date.now().toString(36).toUpperCase()}`;
    const snapshot = lineList.map((l) => ({
      id: l.item.id,
      name: l.item.name,
      qty: l.qty,
      priceLabel: l.priceLabel,
      lineTotal: l.priceInr * l.qty,
    }));

    clear();
    navigate(`/order/${orderId}`, {
      replace: true,
      state: {
        payload,
        lines: snapshot,
        subtotal,
        deliveryInr: DELIVERY_INR,
        total,
        outlet: OUTLET.name,
      },
    });
  }

  if (lineList.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-mist">Your cart is empty. Add dishes before checkout.</p>
        <Link
          to="/menu"
          className="mt-5 inline-block rounded-full bg-moss px-6 py-2.5 text-sm font-semibold text-paper shadow-md transition hover:brightness-105"
        >
          Browse menu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        to="/menu"
        className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-moss transition hover:text-moss-light"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to menu
      </Link>

      <div className="grid gap-10 lg:grid-cols-5">
        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-3xl border border-ink/8 bg-white/90 p-6 shadow-card sm:p-8 lg:col-span-3"
          autoComplete="on"
        >
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            Confirm delivery order
          </h1>
          <p className="text-sm leading-relaxed text-mist">
            Share your delivery details. We’ll prepare the order summary and keep
            the flow ready for payment integration later.
          </p>

          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium text-ink">
              Full name
            </label>
            <input
              id="name"
              name="name"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 text-ink outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
            />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium text-ink">
              Phone
            </label>
            <input
              id="phone"
              name="tel"
              type="tel"
              required
              inputMode="numeric"
              pattern="[0-9+\s-]{10,}"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 text-ink outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
            />
          </div>
          <div>
            <label
              htmlFor="address"
              className="mb-1 block text-sm font-medium text-ink"
            >
              Delivery address
            </label>
            <textarea
              id="address"
              name="street-address"
              required
              rows={3}
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              className="w-full resize-y rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 text-ink outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="city" className="mb-1 block text-sm font-medium text-ink">
                City
              </label>
              <input
                id="city"
                name="city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 text-ink outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
              />
            </div>
            <div>
              <label htmlFor="pin" className="mb-1 block text-sm font-medium text-ink">
              PIN code
              </label>
              <input
                id="pin"
                name="postal-code"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 text-ink outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
              />
            </div>
          </div>
          <div>
            <label htmlFor="notes" className="mb-1 block text-sm font-medium text-ink">
              Notes for kitchen (optional)
            </label>
            <input
              id="notes"
              name="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Allergies, spice level, delivery instructions..."
              className="w-full rounded-xl border border-ink/10 bg-cream/30 px-4 py-3 text-ink outline-none transition focus:border-moss/40 focus:ring-2 focus:ring-moss/20"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-full bg-gradient-to-r from-moss to-moss-light py-3.5 text-sm font-semibold text-paper shadow-md shadow-moss/20 transition hover:brightness-105 sm:w-auto sm:px-12"
          >
            Place order request
          </button>
        </form>

        <aside className="lg:col-span-2">
          <div className="sticky top-24 rounded-3xl border border-ink/8 bg-gradient-to-b from-white/95 to-cream/50 p-6 shadow-card sm:p-7">
            <h2 className="font-display text-lg font-semibold text-ink">Order summary</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {lineList.map(({ item, qty, priceInr, priceLabel }) => (
                <li key={`${item.id}__${priceLabel}`} className="flex justify-between gap-2 text-mist">
                  <span>
                    {item.name}
                    {priceLabel !== "Regular" ? ` (${priceLabel})` : ""} × {qty}
                  </span>
                  <span className="shrink-0 text-ink">₹{priceInr * qty}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-1 border-t border-ink/10 pt-4 text-sm">
              <div className="flex justify-between text-mist">
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>
              <div className="flex justify-between text-mist">
                <span>Delivery</span>
                <span>₹{DELIVERY_INR}</span>
              </div>
              <div className="flex justify-between pt-2 font-display text-lg font-semibold text-ink">
                <span>Total</span>
                <span>₹{total}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
