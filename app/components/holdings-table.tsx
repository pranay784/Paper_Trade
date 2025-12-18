'use client';

import Link from 'next/link';
import { TrendingUp, TrendingDown, ExternalLink, ShoppingCart } from 'lucide-react';
import { Asset } from '../types/dashboard';

interface HoldingsTableProps {
  assets: Asset[];
}

export default function HoldingsTable({ assets }: HoldingsTableProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Current Holdings</h2>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Asset</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-600">Quantity</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-600">Avg Price</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-600">Current Price</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-600">Value</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-600">Change</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => {
              const isPositive = asset.change >= 0;
              return (
                <tr key={asset.symbol} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="py-4 px-4">
                    <Link href={`/stock/${asset.symbol}`} className="block hover:text-blue-600 transition-colors">
                      <div className="font-semibold text-gray-900 hover:text-blue-600">{asset.symbol}</div>
                      <div className="text-sm text-gray-600">{asset.name}</div>
                    </Link>
                  </td>
                  <td className="py-4 px-4 text-right text-gray-900">{asset.quantity}</td>
                  <td className="py-4 px-4 text-right text-gray-900">
                    ${asset.avgPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-4 text-right text-gray-900">
                    ${asset.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-4 text-right font-semibold text-gray-900">
                    ${asset.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <div className={`inline-flex items-center gap-1 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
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
                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="View Details"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/trade?ticker=${asset.symbol}`}
                        className="p-2 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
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
