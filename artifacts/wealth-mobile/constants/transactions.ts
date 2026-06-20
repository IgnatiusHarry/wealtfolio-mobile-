import { Feather } from "@expo/vector-icons";

type FeatherName = keyof typeof Feather.glyphMap;

/**
 * Canonical transaction type ids match what the Supabase `transactions.type`
 * column stores and what the sibling web dashboard reads: `inflow` / `outflow`
 * for cash, `buy` / `sell` for trades. The user-facing `label` is friendlier.
 */
export type TxType = "inflow" | "outflow" | "buy" | "sell";

export interface TxTypeMeta {
  id: TxType;
  label: string;
  icon: FeatherName;
  colorKey: "income" | "expense" | "buy" | "sell";
}

export const TYPES: TxTypeMeta[] = [
  { id: "inflow", label: "Income", icon: "arrow-down-left", colorKey: "income" },
  { id: "outflow", label: "Expense", icon: "arrow-up-right", colorKey: "expense" },
  { id: "buy", label: "Buy", icon: "trending-up", colorKey: "buy" },
  { id: "sell", label: "Sell", icon: "trending-down", colorKey: "sell" },
];

export const CURRENCIES = ["IDR", "USD", "TWD", "SGD", "HKD"];

export const ACCOUNTS = [
  "BCA",
  "Mandiri",
  "Jenius",
  "Ajaib",
  "Interactive Brokers",
  "Other",
];

export const CATEGORIES_INCOME = [
  "Salary",
  "Freelance",
  "Dividend",
  "Interest",
  "Transfer In",
  "Other",
];

export const CATEGORIES_EXPENSE = [
  "Food",
  "Transport",
  "Rent",
  "Utilities",
  "Subscriptions",
  "Shopping",
  "Entertainment",
  "Health",
  "Education",
  "Other",
];

export const CATEGORIES_TRADE = [
  "Investment",
  "IDX Stock",
  "US Stock",
  "ETF",
  "Mutual Fund",
  "Bond",
  "Crypto",
  "Other",
];

export function categoriesFor(type: TxType): string[] {
  if (type === "inflow") return CATEGORIES_INCOME;
  if (type === "outflow") return CATEGORIES_EXPENSE;
  return CATEGORIES_TRADE;
}

export function typeMeta(type: string): TxTypeMeta {
  return TYPES.find((t) => t.id === type) ?? TYPES[1];
}

export function isBuySell(type: TxType): boolean {
  return type === "buy" || type === "sell";
}

const CURRENCY_LOCALE: Record<string, string> = {
  IDR: "id-ID",
  USD: "en-US",
  TWD: "zh-TW",
  SGD: "en-SG",
  HKD: "zh-HK",
};

export function formatAmount(amount: number, currency = "IDR"): string {
  const value = Number(amount) || 0;
  const formatted = value.toLocaleString(CURRENCY_LOCALE[currency] ?? "en-US", {
    maximumFractionDigits: currency === "IDR" ? 0 : 2,
  });
  return `${currency} ${formatted}`;
}
