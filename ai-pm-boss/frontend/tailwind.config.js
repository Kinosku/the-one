/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'Space Mono'", "monospace"],
        display: ["'Syne'", "sans-serif"],
      },
      colors: {
        bg: "#07070d",
        surface: "#0e0e17",
        card: "#13131e",
        border: "#1e1e2e",
        border2: "#2a2a40",
        accent: "#ff3d6b",
        blue: "#3d8eff",
        green: "#00d68f",
        yellow: "#ffb020",
        muted: "#9898b8",
        dim: "#5a5a7a",
      },
    },
  },
  plugins: [],
};
