/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#090b0f",
          panel: "#101319",
          surface: "#161a22",
          hover: "#1e2430",
          border: "#252b38",
          text: "#e5e9f0",
          muted: "#8b95a7",
          accent: "#38bdf8",
          accentHover: "#7dd3fc",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
