'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TrendingUp, TrendingDown, ExternalLink, Loader2, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { FinvizService } from '@/lib/services/finviz-service';
import { StockDetails } from '@/lib/types/finviz';

interface StockDetailsPanelProps {
  ticker: string;
  showFullDetails?: boolean;
}

function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return 'N/A';
  if (typeof value === 'string') return value;
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  return `$${value.toFixed(2)}`;
}

export default function StockDetailsPanel({ ticker, showFullDetails = false }: StockDetailsPanelProps) {
  const [stockData, setStockData] = useState<StockDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(showFullDetails);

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
          setError('Unable to load stock data');
        }
      } catch {
        setError('Failed to fetch stock details');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [ticker]);

  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-center gap-2 text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading stock details...</span>
        </div>
      </div>
    );
  }

  if (error || !stockData) {
    return (
      <div className="bg-amber-50 rounded-lg border border-amber-200 p-4">
        <div className="flex items-center gap-2 text-amber-700">
          <AlertCircle className="w-4 h-4" />
          <span className="text-sm">{error || 'Stock data unavailable'}</span>
        </div>
        <p className="text-xs text-amber-600 mt-2">Start the Finviz API service to view stock details.</p>
      </div>
    );
  }

  const priceChange = stockData.price.change ?? 0;
  const isPositive = priceChange >= 0;

  const performanceData = [
    { name: '1W', value: stockData.performance.perfWeek ?? 0 },
    { name: '1M', value: stockData.performance.perfMonth ?? 0 },
    { name: '3M', value: stockData.performance.perfQuarter ?? 0 },
    { name: 'YTD', value: stockData.performance.perfYtd ?? 0 },
  ];

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-900">{stockData.ticker}</span>
              <span className="text-sm text-gray-500">{stockData.exchange}</span>
            </div>
            <p className="text-sm text-gray-600 truncate max-w-xs">{stockData.company}</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-gray-900">${stockData.price.price?.toFixed(2)}</p>
            <p className={`text-sm font-medium flex items-center justify-end gap-1 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {isPositive ? '+' : ''}{priceChange.toFixed(2)}%
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-gray-50 rounded p-2">
            <p className="text-xs text-gray-500">P/E</p>
            <p className="font-semibold text-gray-900">{stockData.valuation.pe ?? 'N/A'}</p>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <p className="text-xs text-gray-500">Mkt Cap</p>
            <p className="font-semibold text-gray-900">{formatNumber(stockData.valuation.marketCap)}</p>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <p className="text-xs text-gray-500">RSI</p>
            <p className={`font-semibold ${
              (stockData.technical.rsi ?? 50) > 70 ? 'text-red-600' :
              (stockData.technical.rsi ?? 50) < 30 ? 'text-green-600' : 'text-gray-900'
            }`}>{stockData.technical.rsi?.toFixed(1) ?? 'N/A'}</p>
          </div>
        </div>

        <div>
          <p className="text-xs text-gray-500 mb-2">Performance</p>
          <div className="space-y-1">
            {performanceData.map((item) => {
              const maxValue = Math.max(...performanceData.map(d => Math.abs(d.value)), 10);
              const width = Math.min(Math.abs(item.value) / maxValue * 100, 100);
              return (
                <div key={item.name} className="flex items-center gap-2">
                  <span className="text-xs text-gray-500 w-8">{item.name}</span>
                  <div className="flex-1 h-4 bg-gray-100 rounded relative overflow-hidden">
                    <div
                      className={`h-full rounded ${item.value >= 0 ? 'bg-green-500' : 'bg-red-500'}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className={`text-xs font-medium w-14 text-right ${item.value >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {item.value >= 0 ? '+' : ''}{item.value.toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {expanded && (
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">EPS</span>
                <span className="font-medium">{stockData.financials.eps ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Beta</span>
                <span className="font-medium">{stockData.technical.beta ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Target</span>
                <span className="font-medium">${stockData.price.targetPrice?.toFixed(2) ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Rating</span>
                <span className="font-medium">{stockData.analyst.recommendation?.toFixed(2) ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">52W High</span>
                <span className="font-medium">{stockData.price.high52w ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">52W Low</span>
                <span className="font-medium">{stockData.price.low52w ?? 'N/A'}</span>
              </div>
            </div>

            <div className="text-sm">
              <p className="text-gray-500 mb-1">Sector</p>
              <p className="font-medium">{stockData.sector} / {stockData.industry}</p>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 pb-4 flex items-center justify-between">
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {expanded ? 'Less' : 'More'}
        </button>
        <Link
          href={`/stock/${stockData.ticker}`}
          className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
        >
          Full Analysis <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
