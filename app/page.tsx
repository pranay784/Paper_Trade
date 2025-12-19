'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from './context/AuthContext';
import { TrendingUp, TrendingDown, Activity, LogIn, UserPlus } from 'lucide-react';

interface MarketIndex {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

export default function Home() {
  const { user } = useAuth();
  const [marketData] = useState<MarketIndex[]>([
    { symbol: '^DJI', name: 'DOW', price: 48241.5, change: 289.64, changePercent: 0.60 },
    { symbol: '^IXIC', name: 'NASDAQ', price: 23250, change: 223.29, changePercent: 0.97 },
    { symbol: '^GSPC', name: 'S&P 500', price: 6824.81, change: 50.05, changePercent: 0.74 },
    { symbol: '^RUT', name: 'RUSSELL 2000', price: 2506.3, change: 1.81, changePercent: 0.07 },
  ]);

  const topGainers = [
    { ticker: 'AZI', price: 2.83, change: 86.18, volume: '48.46M' },
    { ticker: 'JLHL', price: 5.00, change: 83.93, volume: '216.96K' },
    { ticker: 'PRPH', price: 0.15, change: 43.49, volume: '202.68M' },
    { ticker: 'FOLD', price: 14.22, change: 30.58, volume: '87.12M' },
    { ticker: 'GANX', price: 2.84, change: 26.00, volume: '1.74M' },
  ];

  const topLosers = [
    { ticker: 'NISN', price: 1.94, change: -41.52, volume: '79.71K' },
    { ticker: 'MGRX', price: 0.81, change: -37.82, volume: '2.37M' },
    { ticker: 'ZNB', price: 0.66, change: -35.69, volume: '742.32K' },
    { ticker: 'GALT', price: 4.15, change: -32.63, volume: '1.69M' },
    { ticker: 'PULM', price: 2.87, change: -22.98, volume: '50.98K' },
  ];

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-white">AlphaTrack</h1>
              <p className="text-slate-400 text-sm">Market Overview & Trading Platform</p>
            </div>
            <div className="flex gap-3">
              {user ? (
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Activity className="w-4 h-4" />
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-bold text-white mb-4">Market Indices</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {marketData.map((index) => {
                const isPositive = index.change >= 0;
                return (
                  <div key={index.symbol} className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="text-lg font-bold text-white">{index.name}</h3>
                        <p className="text-2xl font-bold text-white mt-1">{index.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                      </div>
                      {isPositive ? (
                        <TrendingUp className="w-6 h-6 text-green-400" />
                      ) : (
                        <TrendingDown className="w-6 h-6 text-red-400" />
                      )}
                    </div>
                    <div className={`flex items-center gap-2 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                      <span className="font-semibold">{isPositive ? '+' : ''}{index.change.toFixed(2)}</span>
                      <span className="font-semibold">({isPositive ? '+' : ''}{index.changePercent.toFixed(2)}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
              <div className="bg-green-900/30 border-b border-slate-700 px-6 py-4">
                <h2 className="text-lg font-bold text-green-400 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Top Gainers
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-750">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Ticker</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Price</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Change</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Volume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {topGainers.map((stock) => (
                      <tr key={stock.ticker} className="hover:bg-slate-750 transition-colors">
                        <td className="px-6 py-4">
                          <Link href={`/stock/${stock.ticker}`} className="text-blue-400 hover:text-blue-300 font-semibold">
                            {stock.ticker}
                          </Link>
                        </td>
                        <td className="px-6 py-4 text-right text-white font-medium">${stock.price.toFixed(2)}</td>
                        <td className="px-6 py-4 text-right text-green-400 font-bold">+{stock.change.toFixed(2)}%</td>
                        <td className="px-6 py-4 text-right text-slate-400">{stock.volume}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
              <div className="bg-red-900/30 border-b border-slate-700 px-6 py-4">
                <h2 className="text-lg font-bold text-red-400 flex items-center gap-2">
                  <TrendingDown className="w-5 h-5" />
                  Top Losers
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-750">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Ticker</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Price</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Change</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Volume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {topLosers.map((stock) => (
                      <tr key={stock.ticker} className="hover:bg-slate-750 transition-colors">
                        <td className="px-6 py-4">
                          <Link href={`/stock/${stock.ticker}`} className="text-blue-400 hover:text-blue-300 font-semibold">
                            {stock.ticker}
                          </Link>
                        </td>
                        <td className="px-6 py-4 text-right text-white font-medium">${stock.price.toFixed(2)}</td>
                        <td className="px-6 py-4 text-right text-red-400 font-bold">{stock.change.toFixed(2)}%</td>
                        <td className="px-6 py-4 text-right text-slate-400">{stock.volume}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {!user && (
            <section className="bg-gradient-to-r from-blue-900/40 to-slate-800/40 rounded-lg border border-slate-700 p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-3">Start Trading Today</h2>
              <p className="text-slate-300 mb-6">
                Join AlphaTrack to practice trading with $100,000 in virtual cash. Build your portfolio, compete on leaderboards, and sharpen your skills.
              </p>
              <div className="flex gap-4 justify-center">
                <Link
                  href="/signup"
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                  Get Started Free
                </Link>
                <Link
                  href="/login"
                  className="px-6 py-3 bg-slate-700 text-white rounded-lg font-medium hover:bg-slate-600 transition-colors"
                >
                  Sign In
                </Link>
              </div>
            </section>
          )}
        </div>
      </main>

      <footer className="bg-slate-800 border-t border-slate-700 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-slate-400 text-sm">
            AlphaTrack - Paper Trading Platform | Market data is simulated for educational purposes
          </p>
        </div>
      </footer>
    </div>
  );
}
