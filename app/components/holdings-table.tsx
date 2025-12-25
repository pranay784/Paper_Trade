'use client';

import Link from 'next/link';
import { TrendingUp, TrendingDown, ExternalLink, ShoppingCart } from 'lucide-react';
import { Asset } from '../types/dashboard';
import SparklineChart from './sparkline-chart';

interface HoldingsTableProps {
  assets: Asset[];
}

export default function HoldingsTable({ assets }: HoldingsTableProps) {
  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
      <h2 className="text-lg font-semibold text-white mb-6">Current Holdings</h2>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Asset</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Quantity</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Avg Price</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Current Price</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-slate-400 hidden md:table-cell">5D Chart</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Value</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Change</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-slate-400">Actions</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => {
              const isPositive = asset.change >= 0;
              return (
                <tr key={asset.symbol} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                  <td className="py-4 px-4">
                    <Link href={`/stock/${asset.symbol}`} className="block hover:text-blue-400 transition-colors">
                      <div className="font-semibold text-white hover:text-blue-400">{asset.symbol}</div>
                      <div className="text-sm text-slate-400">{asset.name}</div>
                    </Link>
                  </td>
                  <td className="py-4 px-4 text-right text-white">{asset.quantity}</td>
                  <td className="py-4 px-4 text-right text-white">
                    ${asset.avgPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-4 text-right text-white">
                    ${asset.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-4 hidden md:table-cell">
                    <div className="flex justify-center">
                      <SparklineChart
                        currentPrice={asset.currentPrice}
                        previousClose={asset.previousClose}
                      />
                    </div>
                  </td>
                  <td className="py-4 px-4 text-right font-semibold text-white">
                    ${asset.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <div className={`inline-flex items-center gap-1 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                      {isPositive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                      <span className="font-medium">
                        {isPositive ? '+' : ''}${asset.change.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-sm">
                        ({isPositive ? '+' : ''}{asset.changePercent.toFixed(2)}%)
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="flex items-center justify-center gap-2">
                      <Link
                        href={`/stock/${asset.symbol}`}
                        className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-lg transition-colors"
                        title="View Details"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/trade?ticker=${asset.symbol}`}
                        className="p-2 text-slate-400 hover:text-green-400 hover:bg-slate-700 rounded-lg transition-colors"
                        title="Trade"
                      >
                        <ShoppingCart className="w-4 h-4" />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
