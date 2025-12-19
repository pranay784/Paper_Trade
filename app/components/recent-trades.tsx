'use client';

import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Trade } from '../types/dashboard';

interface RecentTradesProps {
  trades: Trade[];
}

export default function RecentTrades({ trades }: RecentTradesProps) {
  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
      <h2 className="text-lg font-semibold text-white mb-6">Recent Trades</h2>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Symbol</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Type</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Quantity</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Price</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Total</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Time</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((trade) => (
              <tr key={trade.id} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                <td className="py-4 px-4">
                  <span className="font-semibold text-white">{trade.symbol}</span>
                </td>
                <td className="py-4 px-4">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
                    trade.type === 'buy'
                      ? 'bg-green-900/30 text-green-400'
                      : 'bg-red-900/30 text-red-400'
                  }`}>
                    {trade.type === 'buy' ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {trade.type.toUpperCase()}
                  </span>
                </td>
                <td className="py-4 px-4 text-right text-white">{trade.quantity}</td>
                <td className="py-4 px-4 text-right text-white">
                  ${trade.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="py-4 px-4 text-right font-semibold text-white">
                  ${trade.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="py-4 px-4 text-sm text-slate-400">
                  {new Date(trade.timestamp).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
