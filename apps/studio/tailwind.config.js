/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#09090D",
          panel: "#121219",
          surface: "#191922",
          hover: "#22222D",
          active: "#2A2A38",
          border: "#292934",
          borderLight: "#343442",
          text: "#F3F3F6",
          secondary: "#A1A1AE",
          muted: "#737381",
          accent: "#40BFF0",
          accentHover: "#5DCBF5",
          accentPressed: "#2DAAD9",
          danger: "#E55353",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        control: "0 1px 2px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
        panel: "0 12px 32px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(255, 255, 255, 0.03)",
        accent: "0 1px 2px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
      },
    },
  },
  plugins: [],
};
