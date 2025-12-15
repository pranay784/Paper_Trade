export interface Profile {
  id: string;
  username: string | null;
  full_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  account_number: string;
  account_type: string;
  balance: number;
  initial_balance: number;
  total_realized_pnl: number;
  created_at: string;
}

export interface Holding {
  id: string;
  account_id: string;
  ticker: string;
  quantity: number;
  average_cost: number;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  account_id: string;
  ticker: string;
  transaction_type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fees: number;
  net_amount: number;
  order_type: 'MARKET' | 'LIMIT' | 'STOP';
  status: 'PENDING' | 'FILLED' | 'CANCELLED';
  limit_price: number | null;
  cost_basis: number | null;
  realized_pnl: number;
  executed_at: string;
  created_at: string;
}

export interface Security {
  ticker: string;
  company_name: string;
  current_price: number;
  previous_close: number | null;
  last_updated: string;
}

export interface DailySnapshot {
  id: string;
  account_id: string;
  snapshot_date: string;
  total_value: number;
  holdings_value: number;
  cash_balance: number;
  unrealized_pnl: number;
  realized_pnl: number;
  day_change: number;
  day_change_percent: number;
  created_at: string;
}

export interface LeaderboardStat {
  id: string;
  user_id: string;
  account_id: string;
  total_value: number;
  total_return: number;
  return_percentage: number;
  rank: number | null;
  period: 'daily' | 'weekly' | 'monthly' | 'all_time';
  calculated_at: string;
  profile?: Profile;
}
