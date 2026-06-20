import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";

import type { TxType } from "@/constants/transactions";

export interface Transaction {
  id: string | number;
  date: string;
  type: string;
  category: string | null;
  subcategory: string | null;
  description: string | null;
  amount: number;
  currency: string;
  fx_rate: number | null;
  amount_idr: number | null;
  account: string | null;
  symbol: string | null;
  qty: number | null;
  price: number | null;
  broker: string | null;
  notes: string | null;
  created_at?: string;
}

export interface NewTransaction {
  type: TxType;
  date: string;
  amount: number;
  currency: string;
  category: string;
  account: string;
  notes: string;
  symbol?: string;
  qty?: number;
  price?: number;
}

interface TransactionsResponse {
  data: Transaction[];
  count: number;
}

export interface TransactionQuery {
  limit?: number;
  offset?: number;
  type?: TxType;
  month?: string;
}

function buildQuery(params: TransactionQuery): string {
  const search = new URLSearchParams();
  search.set("limit", String(params.limit ?? 200));
  search.set("offset", String(params.offset ?? 0));
  if (params.type) search.set("type", params.type);
  if (params.month) search.set("month", params.month);
  return search.toString();
}

export const transactionKeys = {
  all: ["transactions"] as const,
  list: (params: TransactionQuery) => ["transactions", params] as const,
};

export function useTransactions(params: TransactionQuery = {}) {
  return useQuery({
    queryKey: transactionKeys.list(params),
    queryFn: () =>
      customFetch<TransactionsResponse>(`/api/transactions?${buildQuery(params)}`, {
        responseType: "json",
      }),
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NewTransaction) =>
      customFetch<{ data: Transaction; success: boolean }>("/api/transactions", {
        method: "POST",
        body: JSON.stringify(body),
        responseType: "json",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transactionKeys.all });
    },
  });
}

export interface Account {
  id: string | number;
  name: string;
  balance: number;
  currency: string;
  balance_idr?: number | null;
  type?: string | null;
}

export interface PortfolioPosition {
  asset_id?: string | number;
  symbol?: string | null;
  asset_name?: string | null;
  asset_type?: string | null;
  quantity?: number | null;
  current_price?: number | null;
  current_value_idr?: number | null;
  total_invested_idr?: number | null;
  unrealized_pnl_idr?: number | null;
}

interface ListResponse<T> {
  data: T[];
  count: number;
}

export interface PricesResponse {
  fxRates?: Record<string, number>;
  portfolio?: PortfolioPosition[];
}

export function useAccounts() {
  return useQuery({
    queryKey: ["accounts"],
    queryFn: () =>
      customFetch<ListResponse<Account>>("/api/data?table=accounts&limit=100", {
        responseType: "json",
      }),
  });
}

export function usePortfolioLive() {
  return useQuery({
    queryKey: ["portfolio-live"],
    queryFn: () =>
      customFetch<ListResponse<PortfolioPosition>>(
        "/api/dashboard-data?table=v_portfolio_live&limit=200",
        { responseType: "json" },
      ),
  });
}

export function usePrices() {
  return useQuery({
    queryKey: ["prices"],
    queryFn: () =>
      customFetch<PricesResponse>("/api/prices", { responseType: "json" }),
    staleTime: 60_000,
  });
}

export interface NetWorth {
  netWorth: number;
  cash: number;
  invested: number;
  totalInvested: number;
  pnl: number;
  returnPct: number;
  accountsCount: number;
  positionsCount: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

export function useNetWorth(): NetWorth {
  const accountsQ = useAccounts();
  const portfolioQ = usePortfolioLive();
  const pricesQ = usePrices();

  const accounts = accountsQ.data?.data ?? [];
  const livePortfolio = pricesQ.data?.portfolio ?? [];
  const portfolio =
    livePortfolio.length > 0 ? livePortfolio : portfolioQ.data?.data ?? [];
  const fxRates: Record<string, number> = { IDR: 1, ...(pricesQ.data?.fxRates ?? {}) };

  const invested = portfolio.reduce(
    (s, p) => s + (Number(p.current_value_idr) || Number(p.total_invested_idr) || 0),
    0,
  );
  const totalInvested = portfolio.reduce(
    (s, p) => s + (Number(p.total_invested_idr) || 0),
    0,
  );
  const cash = accounts.reduce((s, a) => {
    const balanceIdr = Number(a.balance_idr) || 0;
    const rate = Number(fxRates[a.currency || "IDR"]) || 1;
    const calc = balanceIdr > 0 ? balanceIdr : Number(a.balance || 0) * rate;
    return Number.isNaN(calc) ? s : s + calc;
  }, 0);

  const pnl = invested - totalInvested;
  const returnPct = totalInvested > 0 ? (invested / totalInvested - 1) * 100 : 0;

  return {
    netWorth: cash + invested,
    cash,
    invested,
    totalInvested,
    pnl,
    returnPct,
    accountsCount: accounts.length,
    positionsCount: portfolio.length,
    isLoading: accountsQ.isLoading || portfolioQ.isLoading || pricesQ.isLoading,
    isError: accountsQ.isError && portfolioQ.isError,
    refetch: () => {
      accountsQ.refetch();
      portfolioQ.refetch();
      pricesQ.refetch();
    },
  };
}

export interface AssistantResponse {
  kind: "transaction" | "answer" | string;
  reply: string;
  transaction?: Transaction;
}

export function useAssistant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      customFetch<AssistantResponse>("/api/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ message }),
        responseType: "json",
      }),
    onSuccess: (res) => {
      if (res.kind === "transaction") {
        queryClient.invalidateQueries({ queryKey: transactionKeys.all });
      }
    },
  });
}

export interface VoiceAssistantResponse extends AssistantResponse {
  transcript: string;
}

export function useVoiceAssistant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { audio: string; format: string }) =>
      customFetch<VoiceAssistantResponse>("/api/assistant/voice", {
        method: "POST",
        body: JSON.stringify(payload),
        responseType: "json",
      }),
    onSuccess: (res) => {
      if (res.kind === "transaction") {
        queryClient.invalidateQueries({ queryKey: transactionKeys.all });
      }
    },
  });
}

/* ------------------------------------------------------------------ *
 * Snapshots (net-worth history)
 * ------------------------------------------------------------------ */

export interface Snapshot {
  id: string | number;
  date: string;
  total_value: number | null;
  total_invested: number | null;
  investment_value: number | null;
  cash_value: number | null;
  gains: number | null;
  losses: number | null;
  created_at?: string;
}

interface SnapshotsResponse {
  data: Snapshot[];
  count: number;
  limit: number;
}

export function useSnapshots() {
  return useQuery({
    queryKey: ["snapshots"],
    queryFn: () =>
      customFetch<SnapshotsResponse>("/api/snapshots?limit=500", {
        responseType: "json",
      }),
    staleTime: 60_000,
  });
}

/* ------------------------------------------------------------------ *
 * Goals (CRUD)
 * ------------------------------------------------------------------ */

export interface Goal {
  id: string | number;
  title: string;
  description?: string | null;
  target_amount: number;
  current_amount: number;
  target_date?: string | null;
  category?: string | null;
  color?: string | null;
  icon?: string | null;
  status?: string | null;
  created_at?: string;
}

export interface NewGoal {
  title: string;
  description?: string;
  target_amount: number;
  current_amount?: number;
  target_date?: string;
  category?: string;
  color?: string;
  icon?: string;
}

interface GoalsResponse {
  data: Goal[];
  fallback?: string;
}

export const goalKeys = {
  all: ["goals"] as const,
};

export function useGoals() {
  return useQuery({
    queryKey: goalKeys.all,
    queryFn: () =>
      customFetch<GoalsResponse>("/api/goals", { responseType: "json" }),
  });
}

export function useCreateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NewGoal) =>
      customFetch<{ data: Goal; success: boolean }>("/api/goals", {
        method: "POST",
        body: JSON.stringify(body),
        responseType: "json",
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
}

export function useUpdateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Goal> & { id: string | number }) =>
      customFetch<{ data: Goal; success: boolean }>("/api/goals", {
        method: "PUT",
        body: JSON.stringify(body),
        responseType: "json",
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
}

export function useDeleteGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      customFetch<{ success: boolean }>(`/api/goals`, {
        method: "DELETE",
        body: JSON.stringify({ id }),
        responseType: "json",
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
}

/* ------------------------------------------------------------------ *
 * Fee summary
 * ------------------------------------------------------------------ */

export interface FeeSummary {
  summary: {
    totalFees: number;
    feeRatio: string;
    monthlyAvg: number;
    transactionCount: number;
  };
  byCategory: { category: string; total: number; count: number }[];
  trend: { month: string; total: number; count: number }[];
}

export function useFeeSummary() {
  return useQuery({
    queryKey: ["fee-summary"],
    queryFn: () =>
      customFetch<FeeSummary>("/api/fee-summary", { responseType: "json" }),
    staleTime: 60_000,
  });
}

/* ------------------------------------------------------------------ *
 * AI insights
 * ------------------------------------------------------------------ */

export interface AiInsights {
  cached?: boolean;
  content: string;
  model?: string;
  generatedAt?: string;
}

export function useAiInsights() {
  return useQuery({
    queryKey: ["ai-insights"],
    queryFn: () =>
      customFetch<AiInsights>("/api/ai-insights", { responseType: "json" }),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useGenerateInsights() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      customFetch<AiInsights>("/api/ai-insights", {
        method: "POST",
        body: JSON.stringify({}),
        responseType: "json",
      }),
    onSuccess: (data) => queryClient.setQueryData(["ai-insights"], data),
  });
}

/* ------------------------------------------------------------------ *
 * FX live rates
 * ------------------------------------------------------------------ */

export interface FxRate {
  rate: number;
  ratePer1: number;
  ratePrev: number;
  changePct: number;
  trend: "up" | "down" | "flat";
  window: string;
  source: string;
}

export interface FxLiveResponse {
  rates: Record<string, FxRate>;
  updatedAt?: string;
  cached?: boolean;
}

export function useFxLive() {
  return useQuery({
    queryKey: ["fx-live"],
    queryFn: () =>
      customFetch<FxLiveResponse>("/api/fx-live", { responseType: "json" }),
    staleTime: 5 * 60_000,
  });
}

/* ------------------------------------------------------------------ *
 * Trade matches (realized P&L)
 * ------------------------------------------------------------------ */

export interface TradeMatch {
  symbol: string;
  assetName?: string | null;
  qty: number;
  buyDate: string;
  sellDate: string;
  buyPrice: number;
  sellPrice: number;
  buyAmount: number;
  sellAmount: number;
  pnl: number;
  pnlPct: number;
  holdingDays: number;
  broker?: string | null;
}

export interface TradeMatchesResponse {
  matches: TradeMatch[];
  stats: {
    total: number;
    wins: number;
    losses: number;
    winRate: number;
    totalRealized: number;
    bySymbol: { symbol: string; pnl: number; count: number }[];
  };
  unmatched: { type: string; symbol: string; remainingQty: number; date: string }[];
}

export function useTradeMatches() {
  return useQuery({
    queryKey: ["trade-matches"],
    queryFn: () =>
      customFetch<TradeMatchesResponse>("/api/trade-matches", {
        responseType: "json",
      }),
    staleTime: 60_000,
  });
}

/* ------------------------------------------------------------------ *
 * Stocks (watchlist / recommendations)
 * ------------------------------------------------------------------ */

export interface StockSentiment {
  score?: number;
  label?: string;
  bullish?: number;
  bearish?: number;
}

export interface WatchlistItem {
  symbol: string;
  price: number;
  change: number;
  changePct: number;
  currency: string;
  volume?: number;
  sentiment?: StockSentiment;
  headlines?: { title: string; url?: string }[];
  source?: string;
}

export function useWatchlist() {
  return useQuery({
    queryKey: ["stocks", "watchlist"],
    queryFn: () =>
      customFetch<{ watchlist: WatchlistItem[]; timestamp?: string }>(
        "/api/stocks?action=watchlist",
        { responseType: "json" },
      ),
    staleTime: 2 * 60_000,
    retry: false,
  });
}

/* ------------------------------------------------------------------ *
 * Settings
 * ------------------------------------------------------------------ */

export interface UserSettings {
  currency?: string;
  theme?: string;
  aiModel?: string;
  [key: string]: unknown;
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () =>
      customFetch<{ settings: UserSettings; updatedAt?: string; source?: string }>(
        "/api/settings",
        { responseType: "json" },
      ),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<UserSettings>) =>
      customFetch<{ success: boolean; settings: UserSettings }>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify(patch),
        responseType: "json",
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  });
}

/* ------------------------------------------------------------------ *
 * AI models
 * ------------------------------------------------------------------ */

export interface AiModel {
  id: string;
  name: string;
  provider: string;
  status?: string;
}

export interface ModelProvider {
  id: string;
  label: string;
  status?: string;
  models: AiModel[];
}

export function useModels() {
  return useQuery({
    queryKey: ["models"],
    queryFn: () =>
      customFetch<{
        providers: ModelProvider[];
        serverHints?: { hasOpenRouter?: boolean; hasOpenAICompatibleEnv?: boolean };
      }>("/api/models", { responseType: "json" }),
    staleTime: 10 * 60_000,
    retry: false,
  });
}

/* ------------------------------------------------------------------ *
 * Telegram
 * ------------------------------------------------------------------ */

export interface TelegramStatus {
  connection?: {
    id?: string | number;
    user_id?: string;
    link_code?: string;
    is_active?: boolean;
    [key: string]: unknown;
  } | null;
  session?: Record<string, unknown>;
  diagnostics?: { botTokenConfigured?: boolean; webhookLastHitAt?: string | null;
    [key: string]: unknown };
  links?: { telegramStart?: string };
  recentEvents?: unknown[];
}

export function useTelegramStatus() {
  return useQuery({
    queryKey: ["telegram", "status"],
    queryFn: () =>
      customFetch<TelegramStatus>("/api/telegram/status", {
        responseType: "json",
      }),
    retry: false,
  });
}

export function useTelegramConnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      customFetch<TelegramStatus & { success: boolean }>("/api/telegram/connect", {
        method: "POST",
        body: JSON.stringify({}),
        responseType: "json",
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["telegram", "status"] }),
  });
}

export function useTelegramDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      customFetch<{ success: boolean }>("/api/telegram/disconnect", {
        method: "POST",
        body: JSON.stringify({}),
        responseType: "json",
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["telegram", "status"] }),
  });
}
