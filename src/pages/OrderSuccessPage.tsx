import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";

type OrderState = {
  payload: {
    customerName: string;
    phone: string;
    addressLine: string;
    city: string;
    pin: string;
    notes: string;
  };
  lines: { id: string; name: string; qty: number; priceLabel?: string; lineTotal: number }[];
  subtotal: number;
  deliveryInr: number;
  total: number;
  outlet: string;
};

export function OrderSuccessPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const state = location.state as OrderState | undefined;

  if (!state?.payload || !state.lines) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-mist">No order details here. Start a new order from the menu.</p>
        <Link
          to="/"
          className="mt-4 inline-block font-medium text-moss underline underline-offset-4"
        >
          Menu
        </Link>
      </div>
    );
  }

  const { payload, lines, subtotal, deliveryInr, total, outlet } = state;
  useEffect(() => {
    try {
      const compact = lines.map((l) => ({ id: l.id, qty: l.qty, priceLabel: l.priceLabel }));
      localStorage.setItem("kg-last-order", JSON.stringify(compact));
    } catch {
      // ignore
    }
  }, [lines]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="mb-10 flex flex-col items-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-moss/10 ring-4 ring-moss/10">
          <CheckCircle2 className="h-9 w-9 text-moss" aria-hidden />
        </div>
        <h1 className="font-display mt-5 text-2xl font-semibold text-ink sm:text-3xl">
          Order placed
        </h1>
        <p className="mt-2 text-mist">
          Reference <span className="font-mono font-medium text-ink">{orderId}</span>
        </p>
        <p className="mt-1 text-sm text-mist">
          Your Kitchen Garden order request is ready. Save this reference for follow-up.
        </p>
      </div>

      <div className="rounded-3xl border-2 border-dashed border-moss/25 bg-white/95 p-6 font-mono text-sm shadow-card sm:p-8">
        <div className="border-b border-ink/15 pb-4 text-center">
          <p className="text-xs uppercase tracking-widest text-mist">Kitchen ticket</p>
          <p className="mt-1 font-semibold text-ink">{outlet}</p>
          <p className="text-mist">{new Date().toLocaleString()}</p>
        </div>
        <div className="space-y-2 py-4">
          {lines.map((l) => (
            <div key={l.id} className="flex justify-between gap-4">
              <span>
                {l.qty}× {l.name}
                {l.priceLabel && l.priceLabel !== "Regular" ? ` (${l.priceLabel})` : ""}
              </span>
              <span>₹{l.lineTotal}</span>
            </div>
          ))}
        </div>
        <div className="space-y-1 border-t border-ink/15 pt-4">
          <div className="flex justify-between text-mist">
            <span>Subtotal</span>
            <span>₹{subtotal}</span>
          </div>
          <div className="flex justify-between text-mist">
            <span>Delivery</span>
            <span>₹{deliveryInr}</span>
          </div>
          <div className="flex justify-between pt-2 text-base font-semibold text-ink">
            <span>Total</span>
            <span>₹{total}</span>
          </div>
        </div>
        <div className="mt-6 border-t border-ink/15 pt-4 text-mist">
          <p className="font-semibold text-ink">{payload.customerName}</p>
          <p>{payload.phone}</p>
          <p className="mt-2 whitespace-pre-line">{payload.addressLine}</p>
          <p>
            {payload.city} — {payload.pin}
          </p>
          {payload.notes ? (
            <p className="mt-3 border border-ink/10 bg-paper/50 p-2 text-ink">
              Note: {payload.notes}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link
          to="/menu"
          className="rounded-full bg-gradient-to-r from-ink to-ink/90 px-7 py-3 text-sm font-semibold text-paper shadow-card transition hover:brightness-110"
        >
          Repeat / new order
        </Link>
        <Link
          to="/explore"
          className="rounded-full border-2 border-moss bg-moss/5 px-7 py-3 text-sm font-semibold text-moss transition hover:bg-moss/10"
        >
          Open 3D space
        </Link>
      </div>
    </div>
  );
}
