import { NextResponse } from 'next/server';
import yahooFinance from 'yahoo-finance2';
import { StockDetails } from '@/lib/types/finviz';

interface QuoteResult {
  regularMarketPrice?: number;
  regularMarketPreviousClose?: number;
  regularMarketVolume?: number;
  averageDailyVolume10Day?: number;
  averageDailyVolume3Month?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  fiftyTwoWeekChangePercent?: number;
  fiftyDayAverage?: number;
  twoHundredDayAverage?: number;
  marketCap?: number;
  trailingPE?: number;
  forwardPE?: number;
  priceToBook?: number;
  epsTrailingTwelveMonths?: number;
  epsForward?: number;
  sharesOutstanding?: number;
  longName?: string;
  shortName?: string;
  exchange?: string;
  quoteType?: string;
  beta?: number;
}

interface QuoteSummaryResult {
  assetProfile?: {
    sector?: string;
    industry?: string;
    country?: string;
    longBusinessSummary?: string;
    fullTimeEmployees?: number;
  };
  summaryDetail?: {
    priceToSalesTrailing12Months?: number;
    dividendRate?: number;
  };
  financialData?: {
    totalRevenue?: number;
    netIncomeToCommon?: number;
    grossMargins?: number;
    operatingMargins?: number;
    profitMargins?: number;
    returnOnAssets?: number;
    returnOnEquity?: number;
    currentRatio?: number;
    quickRatio?: number;
    debtToEquity?: number;
    targetMeanPrice?: number;
    recommendationMean?: number;
  };
  defaultKeyStatistics?: {
    enterpriseValue?: number;
    pegRatio?: number;
    enterpriseToEbitda?: number;
    enterpriseToRevenue?: number;
    earningsQuarterlyGrowth?: number;
    heldPercentInsiders?: number;
    heldPercentInstitutions?: number;
    sharesOutstanding?: number;
    floatShares?: number;
    shortPercentOfFloat?: number;
    shortRatio?: number;
    sharesShort?: number;
    beta?: number;
    payoutRatio?: number;
    bookValue?: number;
  };
  calendarEvents?: {
    exDividendDate?: Date;
    earnings?: {
      earningsDate?: Date[];
    };
  };
}

export async function GET(
  request: Request,
  { params }: { params: { ticker: string } }
) {
  try {
    const ticker = params.ticker.toUpperCase().trim();

    const quoteResult = await yahooFinance.quote(ticker);
    const quote = quoteResult as unknown as QuoteResult;

    let quoteSummary: QuoteSummaryResult | null = null;
    try {
      const result = await yahooFinance.quoteSummary(ticker, {
        modules: ['assetProfile', 'summaryDetail', 'financialData', 'defaultKeyStatistics', 'calendarEvents'] as const,
      });
      quoteSummary = result as unknown as QuoteSummaryResult;
    } catch {
      quoteSummary = null;
    }

    if (!quote) {
      return NextResponse.json({ error: 'Stock not found' }, { status: 404 });
    }

    const profile = quoteSummary?.assetProfile;
    const summaryDetail = quoteSummary?.summaryDetail;
    const financialData = quoteSummary?.financialData;
    const keyStats = quoteSummary?.defaultKeyStatistics;
    const calendar = quoteSummary?.calendarEvents;

    const currentPrice = quote.regularMarketPrice ?? 0;
    const previousClose = quote.regularMarketPreviousClose ?? 0;
    const changePercent = previousClose > 0 ? ((currentPrice - previousClose) / previousClose) * 100 : 0;

    const fiftyTwoWeekHigh = quote.fiftyTwoWeekHigh;
    const fiftyTwoWeekLow = quote.fiftyTwoWeekLow;
    const high52wPercent = fiftyTwoWeekHigh && currentPrice ? ((currentPrice - fiftyTwoWeekHigh) / fiftyTwoWeekHigh) * 100 : null;
    const low52wPercent = fiftyTwoWeekLow && currentPrice ? ((currentPrice - fiftyTwoWeekLow) / fiftyTwoWeekLow) * 100 : null;

    const result: StockDetails = {
      ticker: ticker,
      company: quote.longName ?? quote.shortName ?? null,
      sector: profile?.sector ?? null,
      industry: profile?.industry ?? null,
      country: profile?.country ?? null,
      exchange: quote.exchange ?? null,
      index: null,
      description: profile?.longBusinessSummary ?? null,
      valuation: {
        marketCap: quote.marketCap ?? null,
        enterpriseValue: keyStats?.enterpriseValue ?? null,
        pe: quote.trailingPE ?? null,
        forwardPe: quote.forwardPE ?? null,
        peg: keyStats?.pegRatio ?? null,
        ps: summaryDetail?.priceToSalesTrailing12Months ?? null,
        pb: quote.priceToBook ?? null,
        pc: null,
        pfcf: null,
        evEbitda: keyStats?.enterpriseToEbitda ?? null,
        evSales: keyStats?.enterpriseToRevenue ?? null,
      },
      financials: {
        eps: quote.epsTrailingTwelveMonths ?? null,
        epsNextY: quote.epsForward ?? null,
        epsNextQ: null,
        epsThisY: keyStats?.earningsQuarterlyGrowth ? `${(keyStats.earningsQuarterlyGrowth * 100).toFixed(1)}%` : null,
        epsNextYPercent: null,
        epsNext5Y: null,
        epsPast5Y: null,
        sales: financialData?.totalRevenue ?? null,
        income: financialData?.netIncomeToCommon ?? null,
        grossMargin: financialData?.grossMargins ? financialData.grossMargins * 100 : null,
        operMargin: financialData?.operatingMargins ? financialData.operatingMargins * 100 : null,
        profitMargin: financialData?.profitMargins ? financialData.profitMargins * 100 : null,
        roa: financialData?.returnOnAssets ? financialData.returnOnAssets * 100 : null,
        roe: financialData?.returnOnEquity ? financialData.returnOnEquity * 100 : null,
        roic: null,
        currentRatio: financialData?.currentRatio ?? null,
        quickRatio: financialData?.quickRatio ?? null,
        debtEq: financialData?.debtToEquity ? financialData.debtToEquity / 100 : null,
        ltDebtEq: null,
      },
      ownership: {
        insiderOwn: keyStats?.heldPercentInsiders ? keyStats.heldPercentInsiders * 100 : null,
        insiderTrans: null,
        instOwn: keyStats?.heldPercentInstitutions ? keyStats.heldPercentInstitutions * 100 : null,
        instTrans: null,
        sharesOutstand: keyStats?.sharesOutstanding ?? quote.sharesOutstanding ?? null,
        sharesFloat: keyStats?.floatShares ?? null,
        shortFloat: keyStats?.shortPercentOfFloat ? keyStats.shortPercentOfFloat * 100 : null,
        shortRatio: keyStats?.shortRatio ?? null,
        shortInterest: keyStats?.sharesShort ?? null,
      },
      performance: {
        perfWeek: null,
        perfMonth: null,
        perfQuarter: null,
        perfHalfY: null,
        perfYear: quote.fiftyTwoWeekChangePercent ? quote.fiftyTwoWeekChangePercent * 100 : null,
        perfYtd: null,
        perf3Y: null,
        perf5Y: null,
        perf10Y: null,
      },
      technical: {
        beta: keyStats?.beta ?? quote.beta ?? null,
        atr: null,
        volatilityW: null,
        volatilityM: null,
        sma20: null,
        sma50: quote.fiftyDayAverage && currentPrice ? ((currentPrice - quote.fiftyDayAverage) / quote.fiftyDayAverage) * 100 : null,
        sma200: quote.twoHundredDayAverage && currentPrice ? ((currentPrice - quote.twoHundredDayAverage) / quote.twoHundredDayAverage) * 100 : null,
        rsi: null,
        relVolume: quote.regularMarketVolume && quote.averageDailyVolume10Day ? quote.regularMarketVolume / quote.averageDailyVolume10Day : null,
        avgVolume: quote.averageDailyVolume3Month ?? quote.averageDailyVolume10Day ?? null,
        volume: quote.regularMarketVolume ?? null,
      },
      price: {
        price: currentPrice ?? null,
        prevClose: previousClose ?? null,
        change: changePercent,
        high52w: high52wPercent !== null ? `${high52wPercent.toFixed(2)}%` : null,
        low52w: low52wPercent !== null ? `${low52wPercent.toFixed(2)}%` : null,
        targetPrice: financialData?.targetMeanPrice ?? null,
      },
      dividend: {
        dividendTtm: summaryDetail?.dividendRate ? `$${summaryDetail.dividendRate.toFixed(2)}` : null,
        dividendEst: null,
        dividendExDate: calendar?.exDividendDate ? new Date(calendar.exDividendDate).toLocaleDateString() : null,
        payout: keyStats?.payoutRatio ? keyStats.payoutRatio * 100 : null,
        dividendGrowth: null,
      },
      analyst: {
        recommendation: financialData?.recommendationMean ?? null,
        targetPrice: financialData?.targetMeanPrice ?? null,
        ratings: [],
      },
      other: {
        employees: profile?.fullTimeEmployees ?? null,
        ipo: null,
        earnings: calendar?.earnings?.earningsDate?.[0] ? new Date(calendar.earnings.earningsDate[0]).toLocaleDateString() : null,
        optionShort: quote.quoteType === 'EQUITY' ? 'Yes' : null,
        bookSh: keyStats?.bookValue ?? null,
        cashSh: null,
      },
      raw: {},
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error(`Error fetching stock data for ${params.ticker}:`, error);
    return NextResponse.json({ error: 'Failed to fetch stock data' }, { status: 500 });
  }
}
