/**
 * Semantic design tokens for the WealthFolio mobile app.
 *
 * Direction: elegant, minimal, deep-black fintech with a lime/neon-green
 * accent (per the user's chosen reference). The app is locked to dark mode
 * via app.json `userInterfaceStyle: "dark"`, so `dark` is the palette that
 * actually ships; `light` is kept as a sane fallback.
 */

const financial = {
  income: "#4ade80",
  expense: "#f87171",
  buy: "#818cf8",
  sell: "#fbbf24",
};

const lime = "#c7f53e";
const limeDeep = "#a3e635";
const limeInk = "#0c1500";

const colors = {
  light: {
    text: "#0f172a",
    tint: limeDeep,

    background: "#f5f7f4",
    foreground: "#0f172a",

    card: "#ffffff",
    cardForeground: "#0f172a",

    primary: limeDeep,
    primaryForeground: limeInk,

    secondary: "#eef1ec",
    secondaryForeground: "#0f172a",

    muted: "#eef1ec",
    mutedForeground: "#64748b",

    accent: lime,
    accentForeground: limeInk,

    destructive: "#ef4444",
    destructiveForeground: "#ffffff",

    border: "#e2e6e0",
    input: "#f8faf7",

    ...financial,
  },

  dark: {
    text: "#ffffff",
    tint: lime,

    background: "#000000",
    foreground: "#ffffff",

    card: "#121212",
    cardForeground: "#ffffff",

    primary: lime,
    primaryForeground: limeInk,

    secondary: "#1b1b1b",
    secondaryForeground: "#ffffff",

    muted: "#1b1b1b",
    mutedForeground: "#8b9099",

    accent: limeDeep,
    accentForeground: limeInk,

    destructive: "#f87171",
    destructiveForeground: "#1a0606",

    border: "#232323",
    input: "#161616",

    ...financial,
  },

  radius: 8,
};

export default colors;
