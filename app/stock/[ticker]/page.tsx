'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, TrendingUp, TrendingDown, Building2, Globe, BarChart3, Activity, Users, DollarSign, AlertCircle } from 'lucide-react';
import { FinvizService } from '@/lib/services/finviz-service';
import { StockDetails } from '@/lib/types/finviz';

function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return 'N/A';
  if (typeof value === 'string') return value;
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

function formatPercent(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return 'N/A';
  if (typeof value === 'string') return value;
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

function MetricCard({ label, value, suffix = '', isPercent = false, highlight = false }: {
  label: string;
  value: number | string | null | undefined;
  suffix?: string;
  isPercent?: boolean;
  highlight?: boolean;
}) {
  const displayValue = isPercent ? formatPercent(value as number) : (value ?? 'N/A');
  const isPositive = typeof value === 'number' && value > 0;
  const isNegative = typeof value === 'number' && value < 0;

  return (
    <div className={`p-4 rounded-lg ${highlight ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50'}`}>
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className={`text-lg font-semibold mt-1 ${
        isPercent ? (isPositive ? 'text-green-600' : isNegative ? 'text-red-600' : 'text-gray-900') : 'text-gray-900'
      }`}>
        {displayValue}{suffix}
      </p>
    </div>
  );
}

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const ticker = params.ticker as string;
  const [stockData, setStockData] = useState<StockDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      if (!ticker) return;

      setLoading(true);
      setError(null);

      try {
        const data = await FinvizService.getStockDetails(ticker);
        if (data) {
          setStockData(data);
        } else {
          setError('Could not fetch stock data. Make sure the Finviz API service is running.');
        }
      } catch (err) {
        setError('Failed to connect to stock data service.');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [ticker]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading stock data for {ticker?.toUpperCase()}...</p>
        </div>
      </div>
    );
  }

  if (error || !stockData) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center gap-4">
              <button onClick={() => router.back()} className="text-gray-600 hover:text-gray-900">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h1 className="text-2xl font-bold text-gray-900">{ticker?.toUpperCase()}</h1>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 flex items-start gap-4">
            <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-800">Unable to Load Stock Data</h3>
              <p className="text-amber-700 mt-1">{error}</p>
              <p className="text-amber-600 text-sm mt-2">
                To use this feature, start the Finviz API service:
              </p>
              <code className="block bg-amber-100 p-2 rounded mt-2 text-sm">
                cd finviz-api && pip install -r requirements.txt && uvicorn main:app --reload
              </code>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const performanceData = [
    { name: '1W', value: stockData.performance.perfWeek ?? 0 },
    { name: '1M', value: stockData.performance.perfMonth ?? 0 },
    { name: '3M', value: stockData.performance.perfQuarter ?? 0 },
    { name: '6M', value: stockData.performance.perfHalfY ?? 0 },
    { name: 'YTD', value: stockData.performance.perfYtd ?? 0 },
    { name: '1Y', value: stockData.performance.perfYear ?? 0 },
  ];

  const rsiValue = stockData.technical.rsi ?? 50;

  const priceChange = stockData.price.change ?? 0;
  const isPositive = priceChange >= 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => router.back()} className="text-gray-600 hover:text-gray-900">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-gray-900">{stockData.ticker}</h1>
                  <span className="px-2 py-1 bg-gray-100 text-gray-600 text-sm rounded">{stockData.exchange}</span>
                </div>
                <p className="text-gray-600">{stockData.company}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-gray-900">${stockData.price.price?.toFixed(2) ?? 'N/A'}</p>
              <p className={`text-lg font-semibold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                {isPositive ? <TrendingUp className="inline w-5 h-5 mr-1" /> : <TrendingDown className="inline w-5 h-5 mr-1" />}
                {formatPercent(priceChange)}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
            <Building2 className="w-8 h-8 text-blue-600" />
            <div>
              <p className="text-xs text-gray-500">Sector</p>
              <p className="font-semibold text-gray-900">{stockData.sector ?? 'N/A'}</p>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-green-600" />
            <div>
              <p className="text-xs text-gray-500">Industry</p>
              <p className="font-semibold text-gray-900">{stockData.industry ?? 'N/A'}</p>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
            <Globe className="w-8 h-8 text-amber-600" />
            <div>
              <p className="text-xs text-gray-500">Country</p>
              <p className="font-semibold text-gray-900">{stockData.country ?? 'N/A'}</p>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
            <Users className="w-8 h-8 text-slate-600" />
            <div>
              <p className="text-xs text-gray-500">Employees</p>
              <p className="font-semibold text-gray-900">{stockData.other.employees ?? 'N/A'}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600" />
              Performance
            </h2>
            <div className="space-y-3">
              {performanceData.map((item) => {
                const maxValue = Math.max(...performanceData.map(d => Math.abs(d.value)), 20);
                const width = Math.min(Math.abs(item.value) / maxValue * 100, 100);
                return (
                  <div key={item.name} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 w-10 font-medium">{item.name}</span>
                    <div className="flex-1 h-8 bg-gray-100 rounded-lg relative overflow-hidden">
                      <div
                        className={`h-full rounded-lg transition-all ${item.value >= 0 ? 'bg-green-500' : 'bg-red-500'}`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className={`text-sm font-semibold w-20 text-right ${item.value >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {item.value >= 0 ? '+' : ''}{item.value.toFixed(2)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-600" />
              Valuation Metrics
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Market Cap" value={formatNumber(stockData.valuation.marketCap)} />
              <MetricCard label="P/E Ratio" value={stockData.valuation.pe} />
              <MetricCard label="Forward P/E" value={stockData.valuation.forwardPe} />
              <MetricCard label="PEG Ratio" value={stockData.valuation.peg} />
              <MetricCard label="P/S Ratio" value={stockData.valuation.ps} />
              <MetricCard label="P/B Ratio" value={stockData.valuation.pb} />
              <MetricCard label="EV/EBITDA" value={stockData.valuation.evEbitda} />
              <MetricCard label="EV/Sales" value={stockData.valuation.evSales} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Financial Health</h2>
            <div className="space-y-3">
              <MetricCard label="EPS (TTM)" value={stockData.financials.eps} suffix="" />
              <MetricCard label="Revenue" value={formatNumber(stockData.financials.sales)} />
              <MetricCard label="Net Income" value={formatNumber(stockData.financials.income)} />
              <MetricCard label="Profit Margin" value={stockData.financials.profitMargin} isPercent />
              <MetricCard label="ROE" value={stockData.financials.roe} isPercent />
              <MetricCard label="ROA" value={stockData.financials.roa} isPercent />
              <MetricCard label="Debt/Equity" value={stockData.financials.debtEq} />
              <MetricCard label="Current Ratio" value={stockData.financials.currentRatio} />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Technical Indicators</h2>
            <div className="space-y-3">
              <MetricCard label="RSI (14)" value={stockData.technical.rsi} highlight={rsiValue > 70 || rsiValue < 30} />
              <MetricCard label="Beta" value={stockData.technical.beta} />
              <MetricCard label="ATR (14)" value={stockData.technical.atr} />
              <MetricCard label="SMA 20" value={stockData.technical.sma20} isPercent />
              <MetricCard label="SMA 50" value={stockData.technical.sma50} isPercent />
              <MetricCard label="SMA 200" value={stockData.technical.sma200} isPercent />
              <MetricCard label="Volatility (Week)" value={stockData.technical.volatilityW} isPercent />
              <MetricCard label="Avg Volume" value={stockData.technical.avgVolume} />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Price & Target</h2>
            <div className="space-y-3">
              <MetricCard label="Current Price" value={`$${stockData.price.price?.toFixed(2)}`} highlight />
              <MetricCard label="Previous Close" value={`$${stockData.price.prevClose?.toFixed(2)}`} />
              <MetricCard label="52W High" value={stockData.price.high52w} />
              <MetricCard label="52W Low" value={stockData.price.low52w} />
              <MetricCard label="Target Price" value={`$${stockData.price.targetPrice?.toFixed(2)}`} highlight />
              <MetricCard label="Analyst Rating" value={stockData.analyst.recommendation?.toFixed(2)} />
            </div>
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-xs text-blue-600 font-medium">Analyst Recommendation Scale</p>
              <p className="text-xs text-blue-500">1 = Strong Buy, 5 = Strong Sell</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Ownership</h2>
            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Insider Ownership" value={stockData.ownership.insiderOwn} isPercent />
              <MetricCard label="Insider Trans" value={stockData.ownership.insiderTrans} isPercent />
              <MetricCard label="Institutional Own" value={stockData.ownership.instOwn} isPercent />
              <MetricCard label="Institutional Trans" value={stockData.ownership.instTrans} isPercent />
              <MetricCard label="Short Float" value={stockData.ownership.shortFloat} isPercent />
              <MetricCard label="Short Ratio" value={stockData.ownership.shortRatio} />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Dividend Info</h2>
            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Dividend (TTM)" value={stockData.dividend.dividendTtm} />
              <MetricCard label="Dividend Est." value={stockData.dividend.dividendEst} />
              <MetricCard label="Ex-Date" value={stockData.dividend.dividendExDate} />
              <MetricCard label="Payout Ratio" value={stockData.dividend.payout} isPercent />
            </div>
          </div>
        </div>

        {stockData.analyst.ratings && stockData.analyst.ratings.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Analyst Ratings</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-medium text-gray-600">Date</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">Status</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">Firm</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">Rating</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">Price Target</th>
                  </tr>
                </thead>
                <tbody>
                  {stockData.analyst.ratings.map((rating, index) => (
                    <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{rating.Date}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          rating.Status === 'Upgrade' ? 'bg-green-100 text-green-700' :
                          rating.Status === 'Downgrade' ? 'bg-red-100 text-red-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {rating.Status}
                        </span>
                      </td>
                      <td className="py-3 px-4">{rating.Outer}</td>
                      <td className="py-3 px-4">{rating.Rating}</td>
                      <td className="py-3 px-4">{rating.Price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {stockData.description && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">About {stockData.company}</h2>
            <p className="text-gray-600 leading-relaxed">{stockData.description}</p>
          </div>
        )}

        <div className="flex justify-center gap-4">
          <Link
            href={`/trade?ticker=${stockData.ticker}`}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
          >
            Trade {stockData.ticker}
          </Link>
          <button
            onClick={() => router.back()}
            className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
          >
            Go Back
          </button>
        </div>
      </main>
    </div>
  );
}
