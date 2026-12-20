import type { ReactNode } from "react";
import { Header } from "./Header";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        aria-hidden
      >
        <div className="absolute -left-[20%] top-[-10%] h-[min(90vh,720px)] w-[min(90vh,720px)] rounded-full bg-gradient-to-br from-amber-200/25 via-transparent to-transparent blur-3xl" />
        <div className="absolute -right-[15%] bottom-[-20%] h-[70vh] w-[70vh] rounded-full bg-gradient-to-tl from-moss/12 via-clay/5 to-transparent blur-3xl" />
      </div>
      <Header />
      <main className="relative flex-1">{children}</main>
      <footer className="border-t border-ink/8 bg-cream/60 px-4 py-8 text-center text-sm text-mist backdrop-blur-sm">
        <p className="mx-auto max-w-2xl text-balance">
          Pilot outlet · Menu synced with kitchen · Order on{" "}
          <span className="font-medium text-ink">/</span> · Immersive preview on{" "}
          <span className="font-medium text-moss">/explore</span>
        </p>
      </footer>
    </div>
  );
}
