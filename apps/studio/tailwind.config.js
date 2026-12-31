/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#0E1014",
          bgSecondary: "#12151B",
          panel: "#14171D",
          surface: "#1C2029",
          elevated: "#222732",
          hover: "#262C38",
          active: "#2E3544",
          border: "#252B37",
          borderLight: "#323A4A",
          text: "#F2F4F8",
          secondary: "#A4ADBD",
          muted: "#6E7789",
          accent: "#3CC5F3",
          accentHover: "#5BD0F7",
          accentPressed: "#27AFDD",
          accent4d: "#A78BFA",
          accent4dHover: "#BCA5FC",
          danger: "#E55C5C",
        },
      },
      fontFamily: {
        display: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        control: "0 1px 2px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
        float: "0 14px 36px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)",
        panel: "0 20px 50px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 255, 255, 0.04)",
        accent: "0 1px 3px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
      },
    },
  },
  plugins: [],
};
