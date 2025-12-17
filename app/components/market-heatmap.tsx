'use client';

import { TrendingUp, TrendingDown } from 'lucide-react';

interface HeatmapData {
  ticker: string;
  company_name: string;
  current_price: number;
  previous_close: number;
  changePercent: number;
}

interface MarketHeatmapProps {
  securities: HeatmapData[];
}

export default function MarketHeatmap({ securities }: MarketHeatmapProps) {
  const getColorIntensity = (changePercent: number): string => {
    const absChange = Math.abs(changePercent);

    if (changePercent > 0) {
      if (absChange >= 5) return 'bg-green-700 text-white';
      if (absChange >= 3) return 'bg-green-600 text-white';
      if (absChange >= 1) return 'bg-green-500 text-white';
      return 'bg-green-200 text-green-900';
    } else if (changePercent < 0) {
      if (absChange >= 5) return 'bg-red-700 text-white';
      if (absChange >= 3) return 'bg-red-600 text-white';
      if (absChange >= 1) return 'bg-red-500 text-white';
      return 'bg-red-200 text-red-900';
    }
    return 'bg-gray-200 text-gray-900';
  };

  const getSizeClass = (securities: HeatmapData[]): string => {
    const count = securities.length;
    if (count <= 4) return 'grid-cols-2';
    if (count <= 9) return 'grid-cols-3';
    if (count <= 16) return 'grid-cols-4';
    return 'grid-cols-5';
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Market Heatmap</h2>
          <p className="text-sm text-gray-600">Today&apos;s performance by security</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-600 rounded"></div>
            <span className="text-gray-600">Up</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-red-600 rounded"></div>
            <span className="text-gray-600">Down</span>
          </div>
        </div>
      </div>

      {securities.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          No market data available
        </div>
      ) : (
        <div className={`grid ${getSizeClass(securities)} gap-3`}>
          {securities.map((security) => {
            const changePercent = security.previous_close > 0
              ? ((security.current_price - security.previous_close) / security.previous_close) * 100
              : 0;
            const isPositive = changePercent >= 0;

            return (
              <div
                key={security.ticker}
                className={`${getColorIntensity(changePercent)} rounded-lg p-4 transition-all hover:scale-105 hover:shadow-lg cursor-pointer`}
                title={security.company_name}
              >
                <div className="flex flex-col h-full">
                  <div className="flex items-start justify-between mb-2">
                    <span className="font-bold text-sm">{security.ticker}</span>
                    {isPositive ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                  </div>

                  <div className="mt-auto">
                    <div className="text-xl font-bold mb-1">
                      ${security.current_price.toFixed(2)}
                    </div>
                    <div className="text-sm font-semibold">
                      {isPositive ? '+' : ''}{changePercent.toFixed(2)}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>Color intensity indicates magnitude of change</span>
          <span className="flex items-center gap-2">
            <span className="text-green-600 font-medium">Lighter = &lt;1%</span>
            <span>|</span>
            <span className="text-red-600 font-medium">Darker = &gt;5%</span>
          </span>
        </div>
      </div>
    </div>
  );
}
