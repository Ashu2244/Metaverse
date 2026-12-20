/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0c0f14",
        paper: "#f7f4ee",
        cream: "#f0ebe3",
        clay: "#c45c3e",
        moss: "#1f4d3f",
        "moss-light": "#2d6b58",
        mist: "#6b7c8a",
        gold: "#c9a227",
        night: "#06080c",
      },
      fontFamily: {
        sans: ["Outfit", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 4px 6px -1px rgb(12 15 20 / 0.06), 0 12px 24px -6px rgb(12 15 20 / 0.12)",
        "card-hover":
          "0 12px 24px -8px rgb(12 15 20 / 0.15), 0 24px 48px -12px rgb(31 77 63 / 0.12)",
        glow: "0 0 40px -8px rgb(201 162 39 / 0.35)",
      },
      backgroundImage: {
        "mesh-gradient":
          "radial-gradient(at 40% 20%, rgb(240 235 227 / 0.9) 0px, transparent 50%), radial-gradient(at 80% 0%, rgb(31 77 63 / 0.08) 0px, transparent 45%), radial-gradient(at 0% 50%, rgb(196 92 62 / 0.06) 0px, transparent 40%)",
        "hero-shine":
          "linear-gradient(135deg, rgb(247 244 238) 0%, rgb(240 235 227) 40%, rgb(232 244 239) 100%)",
      },
      animation: {
        "fade-up": "fadeUp 0.6s ease-out forwards",
        shimmer: "shimmer 2.5s ease-in-out infinite",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "0.8" },
        },
      },
    },
  },
  plugins: [],
};
