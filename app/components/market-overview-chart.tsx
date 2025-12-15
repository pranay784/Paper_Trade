// @ts-nocheck
'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Security } from '@/lib/supabase/types';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface MarketOverviewChartProps {
  securities: Security[];
}

interface ChartData {
  ticker: string;
  change: number;
  changePercent: number;
  currentPrice: number;
  previousClose: number;
}

export default function MarketOverviewChart({ securities }: MarketOverviewChartProps) {
  const chartData: ChartData[] = securities
    .map(sec => {
      const currentPrice = parseFloat(sec.current_price.toString());
      const previousClose = parseFloat(sec.previous_close?.toString() || sec.current_price.toString());
      const change = currentPrice - previousClose;
      const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

      return {
        ticker: sec.ticker,
        change,
        changePercent,
        currentPrice,
        previousClose,
      };
    })
    .sort((a, b) => b.changePercent - a.changePercent);

  const gainers = chartData.filter(d => d.changePercent > 0).slice(0, 5);
  const losers = chartData.filter(d => d.changePercent < 0).slice(-5).reverse();

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
          <p className="font-semibold text-gray-900">{data.ticker}</p>
          <p className="text-sm text-gray-600">
            Current: ${data.currentPrice.toFixed(2)}
          </p>
          <p className="text-sm text-gray-600">
            Previous: ${data.previousClose.toFixed(2)}
          </p>
          <p className={`text-sm font-semibold ${data.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {data.changePercent >= 0 ? '+' : ''}{data.changePercent.toFixed(2)}%
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Market Overview</h2>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1">
            <TrendingUp className="w-4 h-4 text-green-600" />
            <span className="text-gray-600">
              {chartData.filter(d => d.changePercent > 0).length} Up
            </span>
          </div>
          <div className="flex items-center gap-1">
            <TrendingDown className="w-4 h-4 text-red-600" />
            <span className="text-gray-600">
              {chartData.filter(d => d.changePercent < 0).length} Down
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 className="text-sm font-semibold text-green-700 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Top Gainers
          </h3>
          {/* @ts-ignore */}
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={gainers} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tickFormatter={(value) => `${value.toFixed(1)}%`} />
              <YAxis type="category" dataKey="ticker" width={60} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="changePercent" radius={[0, 4, 4, 0]}>
                {gainers.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill="#10b981" />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-red-700 mb-3 flex items-center gap-2">
            <TrendingDown className="w-4 h-4" />
            Top Losers
          </h3>
          {/* @ts-ignore */}
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={losers} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tickFormatter={(value) => `${value.toFixed(1)}%`} />
              <YAxis type="category" dataKey="ticker" width={60} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="changePercent" radius={[0, 4, 4, 0]}>
                {losers.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill="#ef4444" />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">All Securities</h3>
        <div className="max-h-96 overflow-y-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {chartData.map((item) => (
              <div
                key={item.ticker}
                className="border border-gray-200 rounded-lg p-3 hover:border-gray-300 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-gray-900">{item.ticker}</span>
                  {item.changePercent >= 0 ? (
                    <TrendingUp className="w-4 h-4 text-green-600" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-red-600" />
                  )}
                </div>
                <div className="text-lg font-bold text-gray-900">
                  ${item.currentPrice.toFixed(2)}
                </div>
                <div className={`text-sm font-semibold ${item.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {item.changePercent >= 0 ? '+' : ''}{item.changePercent.toFixed(2)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
