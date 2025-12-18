export interface StockValuation {
  marketCap: number | null;
  enterpriseValue: number | null;
  pe: number | null;
  forwardPe: number | null;
  peg: number | null;
  ps: number | null;
  pb: number | null;
  pc: number | null;
  pfcf: number | null;
  evEbitda: number | null;
  evSales: number | null;
}

export interface StockFinancials {
  eps: number | null;
  epsNextY: number | null;
  epsNextQ: number | null;
  epsThisY: number | string | null;
  epsNextYPercent: number | string | null;
  epsNext5Y: number | string | null;
  epsPast5Y: string | null;
  sales: number | null;
  income: number | null;
  grossMargin: number | null;
  operMargin: number | null;
  profitMargin: number | null;
  roa: number | null;
  roe: number | null;
  roic: number | null;
  currentRatio: number | null;
  quickRatio: number | null;
  debtEq: number | null;
  ltDebtEq: number | null;
}

export interface StockOwnership {
  insiderOwn: number | null;
  insiderTrans: number | null;
  instOwn: number | null;
  instTrans: number | null;
  sharesOutstand: number | string | null;
  sharesFloat: number | string | null;
  shortFloat: number | null;
  shortRatio: number | null;
  shortInterest: number | string | null;
}

export interface StockPerformance {
  perfWeek: number | null;
  perfMonth: number | null;
  perfQuarter: number | null;
  perfHalfY: number | null;
  perfYear: number | null;
  perfYtd: number | null;
  perf3Y: number | null;
  perf5Y: number | null;
  perf10Y: number | null;
}

export interface StockTechnical {
  beta: number | null;
  atr: number | null;
  volatilityW: number | null;
  volatilityM: number | null;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  rsi: number | null;
  relVolume: number | null;
  avgVolume: number | string | null;
  volume: number | string | null;
}

export interface StockPrice {
  price: number | null;
  prevClose: number | null;
  change: number | null;
  high52w: string | null;
  low52w: string | null;
  targetPrice: number | null;
}

export interface StockDividend {
  dividendTtm: string | null;
  dividendEst: string | null;
  dividendExDate: string | null;
  payout: number | null;
  dividendGrowth: string | null;
}

export interface StockRating {
  Date: string;
  Status: string;
  Outer: string;
  Rating: string;
  Price: string;
}

export interface StockAnalyst {
  recommendation: number | null;
  targetPrice: number | null;
  ratings: StockRating[];
}

export interface StockOther {
  employees: number | string | null;
  ipo: string | null;
  earnings: string | null;
  optionShort: string | null;
  bookSh: number | null;
  cashSh: number | null;
}

export interface StockDetails {
  ticker: string;
  company: string | null;
  sector: string | null;
  industry: string | null;
  country: string | null;
  exchange: string | null;
  index: string | null;
  description: string | null;
  valuation: StockValuation;
  financials: StockFinancials;
  ownership: StockOwnership;
  performance: StockPerformance;
  technical: StockTechnical;
  price: StockPrice;
  dividend: StockDividend;
  analyst: StockAnalyst;
  other: StockOther;
  raw: Record<string, unknown>;
}
