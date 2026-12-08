import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./src/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // NEXORA Design System
        navy: {
          50:  "#eef1f8",
          100: "#d5dcee",
          200: "#adb9dd",
          300: "#7a90c8",
          400: "#4f6ab3",
          500: "#2c4d9a",
          600: "#1f3b80",
          700: "#152d65",
          800: "#0f1f4a",
          900: "#0f1629",   // Primary Deep Navy
          950: "#080d1a",
        },
        gold: {
          50:  "#fdf9ed",
          100: "#faf0cc",
          200: "#f5df95",
          300: "#efc85c",
          400: "#e8b233",
          500: "#d4af37",   // Primary Champagne Gold
          600: "#b8921e",
          700: "#93711a",
          800: "#7a5c1b",
          900: "#674d1b",
        },
        brand: {
          primary: "#0f1629",
          accent: "#d4af37",
          success: "#10b981",
          danger: "#ef4444",
          warning: "#f59e0b",
          info: "#3b82f6",
        },
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Bengali", "system-ui", "sans-serif"],
        bengali: ["Noto Sans Bengali", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
        sm: "6px",
        xs: "4px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.05)",
        "card-hover": "0 4px 12px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.08)",
        pos: "0 8px 24px rgba(15,22,41,0.15)",
      },
    },
  },
  plugins: [],
} satisfies Config;
