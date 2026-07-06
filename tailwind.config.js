/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "var(--color-primary)",
          soft: "var(--color-primary-soft)",
          foreground: "#FFFFFF",
        },
        accent: {
          DEFAULT: "var(--color-accent)",
          bright: "var(--color-accent-bright)",
          foreground: "#FFFFFF",
        },
        cream: {
          DEFAULT: "var(--color-cream)",
          alt: "var(--color-cream-alt)",
        },
        gold: "var(--color-gold)",
        danger: "var(--color-red)",
        muted: {
          DEFAULT: "var(--color-cream-alt)",
          foreground: "var(--color-text-muted)",
        },
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "var(--color-text-dark)",
        },
        popover: {
          DEFAULT: "#FFFFFF",
          foreground: "var(--color-text-dark)",
        },
        secondary: {
          DEFAULT: "var(--color-cream-alt)",
          foreground: "var(--color-text-dark)",
        },
        destructive: {
          DEFAULT: "var(--color-red)",
          foreground: "#FFFFFF",
        },
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
