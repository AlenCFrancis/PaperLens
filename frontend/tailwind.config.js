/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // ── Core Canvas ──────────────────────────────
        bg:         "#020B18",
        sidebar:    "#071728",
        card:       "#06192C",
        hover:      "#0C2744",

        // ── Accent ───────────────────────────────────
        accent:     "#19D3F3",
        "accent-dim": "rgba(25,211,243,0.12)",

        // ── Text ─────────────────────────────────────
        "text-primary":   "#EAF4FF",
        "text-secondary": "#94A7BD",
        "text-muted":     "#566E8A",

        // ── Borders ──────────────────────────────────
        border:     "rgba(255,255,255,0.08)",
        "border-hover": "rgba(255,255,255,0.14)",

        // ── State ────────────────────────────────────
        success:  "#22D3A3",
        warning:  "#F59E0B",
        error:    "#F87171",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        card:  "20px",
        badge: "8px",
        pill:  "9999px",
      },
      boxShadow: {
        card:  "0 4px 24px rgba(0,0,0,0.35)",
        "card-hover": "0 8px 32px rgba(0,0,0,0.45)",
        glow:  "0 0 24px rgba(25,211,243,0.18)",
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
