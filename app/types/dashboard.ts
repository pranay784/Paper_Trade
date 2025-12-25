export interface PortfolioStats {
  totalValue: number;
  dayChange: number;
  dayChangePercent: number;
  totalReturn: number;
  totalReturnPercent: number;
}

export interface Trade {
  id: string;
  symbol: string;
  type: 'buy' | 'sell';
  quantity: number;
  price: number;
  timestamp: Date;
  total: number;
}

export interface ChartDataPoint {
  date: string;
  value: number;
}

export interface Asset {
  symbol: string;
  name: string;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  previousClose: number;
  value: number;
  change: number;
  changePercent: number;
}
