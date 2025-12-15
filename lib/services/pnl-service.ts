import { supabase } from '@/lib/supabase/client';
import { Account, Holding, Security, DailySnapshot } from '@/lib/supabase/types';

export interface PnLSummary {
  totalValue: number;
  holdingsValue: number;
  cashBalance: number;
  unrealizedPnL: number;
  realizedPnL: number;
  totalPnL: number;
  totalReturn: number;
  totalReturnPercent: number;
  dayChange: number;
  dayChangePercent: number;
}

export interface HoldingPnL {
  ticker: string;
  companyName: string;
  quantity: number;
  averageCost: number;
  currentPrice: number;
  previousClose: number;
  totalCost: number;
  currentValue: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  dayChange: number;
  dayChangePercent: number;
}

export function calculateHoldingPnL(
  holding: Holding,
  security: Security | undefined
): HoldingPnL {
  const currentPrice = security?.current_price ?? holding.average_cost;
  const previousClose = security?.previous_close ?? currentPrice;
  const totalCost = holding.quantity * holding.average_cost;
  const currentValue = holding.quantity * currentPrice;
  const unrealizedPnL = currentValue - totalCost;
  const unrealizedPnLPercent = totalCost > 0 ? (unrealizedPnL / totalCost) * 100 : 0;
  const dayChange = holding.quantity * (currentPrice - previousClose);
  const dayChangePercent = previousClose > 0 ? ((currentPrice - previousClose) / previousClose) * 100 : 0;

  return {
    ticker: holding.ticker,
    companyName: security?.company_name ?? holding.ticker,
    quantity: holding.quantity,
    averageCost: holding.average_cost,
    currentPrice,
    previousClose,
    totalCost,
    currentValue,
    unrealizedPnL,
    unrealizedPnLPercent,
    dayChange,
    dayChangePercent,
  };
}

export function calculatePortfolioPnL(
  account: Account,
  holdings: Holding[],
  securities: Record<string, Security>
): PnLSummary {
  let holdingsValue = 0;
  let totalCost = 0;
  let dayChange = 0;
  let previousDayHoldingsValue = 0;

  for (const holding of holdings) {
    const security = securities[holding.ticker];
    const holdingPnL = calculateHoldingPnL(holding, security);

    holdingsValue += holdingPnL.currentValue;
    totalCost += holdingPnL.totalCost;
    dayChange += holdingPnL.dayChange;
    previousDayHoldingsValue += holding.quantity * holdingPnL.previousClose;
  }

  const cashBalance = account.balance ?? 0;
  const totalValue = holdingsValue + cashBalance;
  const unrealizedPnL = holdingsValue - totalCost;
  const realizedPnL = account.total_realized_pnl ?? 0;
  const totalPnL = unrealizedPnL + realizedPnL;
  const totalReturn = totalValue - account.initial_balance;
  const totalReturnPercent = account.initial_balance > 0
    ? (totalReturn / account.initial_balance) * 100
    : 0;

  const previousDayTotalValue = previousDayHoldingsValue + cashBalance;
  const dayChangePercent = previousDayTotalValue > 0
    ? (dayChange / previousDayTotalValue) * 100
    : 0;

  return {
    totalValue,
    holdingsValue,
    cashBalance,
    unrealizedPnL,
    realizedPnL,
    totalPnL,
    totalReturn,
    totalReturnPercent,
    dayChange,
    dayChangePercent,
  };
}

export function calculateRealizedPnL(
  sellPrice: number,
  costBasis: number,
  quantity: number,
  fees: number
): number {
  const grossProceeds = sellPrice * quantity;
  const totalCost = costBasis * quantity;
  return grossProceeds - totalCost - fees;
}

export async function getLatestSnapshot(
  accountId: string
): Promise<DailySnapshot | null> {
  const { data } = await supabase
    .from('daily_snapshots')
    .select('*')
    .eq('account_id', accountId)
    .order('snapshot_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}

export async function getSnapshotsForPeriod(
  accountId: string,
  startDate: string,
  endDate: string
): Promise<DailySnapshot[]> {
  const { data } = await supabase
    .from('daily_snapshots')
    .select('*')
    .eq('account_id', accountId)
    .gte('snapshot_date', startDate)
    .lte('snapshot_date', endDate)
    .order('snapshot_date', { ascending: true });

  return data ?? [];
}

export async function createOrUpdateSnapshot(
  accountId: string,
  pnlSummary: PnLSummary,
  snapshotDate?: string
): Promise<DailySnapshot | null> {
  const date = snapshotDate ?? new Date().toISOString().split('T')[0];

  const { data } = await supabase
    .from('daily_snapshots')
    .upsert({
      account_id: accountId,
      snapshot_date: date,
      total_value: pnlSummary.totalValue,
      holdings_value: pnlSummary.holdingsValue,
      cash_balance: pnlSummary.cashBalance,
      unrealized_pnl: pnlSummary.unrealizedPnL,
      realized_pnl: pnlSummary.realizedPnL,
      day_change: pnlSummary.dayChange,
      day_change_percent: pnlSummary.dayChangePercent,
    }, {
      onConflict: 'account_id,snapshot_date',
    })
    .select()
    .maybeSingle();

  return data;
}

export async function getHistoricalPerformance(
  accountId: string,
  days: number = 30
): Promise<{ date: string; value: number }[]> {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const snapshots = await getSnapshotsForPeriod(
    accountId,
    startDate.toISOString().split('T')[0],
    endDate.toISOString().split('T')[0]
  );

  return snapshots.map(s => ({
    date: s.snapshot_date,
    value: s.total_value,
  }));
}
