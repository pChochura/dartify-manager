import type { Config } from "tailwindcss";

const config: Config = {
  future: {
    hoverOnlyWhenSupported: true,
  },
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/domain/**/*.{js,ts,tsx}",
    "./src/lib/**/*.{js,ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          solid: "hsl(var(--primary-solid))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        field: {
          DEFAULT: "hsl(var(--surface-field))",
          foreground: "hsl(var(--surface-field-foreground))",
        },
        "overlay-chrome": "hsl(var(--surface-overlay-chrome))",
        "overlay-body": "hsl(var(--surface-overlay-body))",
        dartify: {
          canvas: "#1E2225",
          primary: "#677580",
          secondary: "#525D66",
          text: "#D1D1D1",
          accent: "#EF3F36",
          wood: "#504134",
          lightCanvas: "#CEDAE3",
          lightPrimary: "#B8C9D6",
          lightSecondary: "#99A8B2",
          lightText: "#1A1A1A",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        control: "var(--radius-control)",
        surface: "var(--radius-surface)",
      },
      boxShadow: {
        overlay: "var(--shadow-overlay)",
        popover: "var(--shadow-popover)",
      },
      transitionTimingFunction: {
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
        spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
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
        "banner-expand": {
          from: { gridTemplateRows: "0fr", opacity: "0", transform: "translateY(-4px)" },
          to: { gridTemplateRows: "1fr", opacity: "1", transform: "translateY(0)" },
        },
        "banner-collapse": {
          from: { gridTemplateRows: "1fr", opacity: "1", transform: "translateY(0)" },
          to: { gridTemplateRows: "0fr", opacity: "0", transform: "translateY(-4px)" },
        },
        "celebration-ring": {
          "0%": { transform: "scale(0.95)", opacity: "0.8" },
          "50%": { opacity: "0.4" },
          "100%": { transform: "scale(1.25)", opacity: "0" },
        },
        "checkmark-pop": {
          "0%": { transform: "scale(0.7)", opacity: "0" },
          "60%": { transform: "scale(1.15)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "particle-burst": {
          "0%": { transform: "translate(0, 0) scale(1)", opacity: "1" },
          "100%": { transform: "translate(var(--particle-x, 0px), var(--particle-y, -16px)) scale(0)", opacity: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "banner-expand": "banner-expand 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "banner-collapse": "banner-collapse 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "celebration-ring": "celebration-ring 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "checkmark-pop": "checkmark-pop 0.18s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
        "particle-burst": "particle-burst 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
