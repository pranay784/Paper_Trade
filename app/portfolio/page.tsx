'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Account, Holding, Security } from '@/lib/supabase/types';
import { calculatePortfolioPnL, calculateHoldingPnL, PnLSummary } from '@/lib/services/pnl-service';
import Link from 'next/link';
import { ArrowLeft, TrendingUp, TrendingDown, DollarSign, PieChart, BarChart2 } from 'lucide-react';
import PortfolioHeatmap from '../components/portfolio-heatmap';

export default function PortfolioPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [securities, setSecurities] = useState<Record<string, Security>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && profile) {
      loadPortfolioData();
    }
  }, [user, profile]);

  useEffect(() => {
    const interval = setInterval(() => {
      reloadSecurities();
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  const reloadSecurities = async () => {
    try {
      const { data: securitiesRes } = await supabase.from('securities').select('*');
      if (securitiesRes) {
        const secMap = securitiesRes.reduce((acc, sec) => {
          acc[sec.ticker] = sec;
          return acc;
        }, {} as Record<string, Security>);
        setSecurities(secMap);
      }
    } catch (error) {
      console.error('Error reloading securities:', error);
    }
  };

  const loadPortfolioData = async () => {
    try {
      const { data: accountData } = await supabase
        .from('accounts')
        .select('*')
        .eq('user_id', profile!.id)
        .maybeSingle();

      if (accountData) {
        setAccount(accountData);

        const [holdingsRes, securitiesRes] = await Promise.all([
          supabase.from('holdings').select('*').eq('account_id', accountData.id),
          supabase.from('securities').select('*')
        ]);

        if (holdingsRes.data) setHoldings(holdingsRes.data);
        if (securitiesRes.data) {
          const secMap = securitiesRes.data.reduce((acc, sec) => {
            acc[sec.ticker] = sec;
            return acc;
          }, {} as Record<string, Security>);
          setSecurities(secMap);
        }
      }
    } catch (error) {
      console.error('Error loading portfolio data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-400">Loading portfolio...</p>
        </div>
      </div>
    );
  }

  if (!user || !account) {
    return null;
  }

  const pnl = calculatePortfolioPnL(account, holdings, securities);

  const allocation = holdings.map(h => {
    const security = securities[h.ticker];
    const holdingPnL = calculateHoldingPnL(h, security);
    const percentage = pnl.totalValue > 0 ? (holdingPnL.currentValue / pnl.totalValue) * 100 : 0;

    return {
      ticker: h.ticker,
      name: holdingPnL.companyName,
      value: holdingPnL.currentValue,
      percentage
    };
  });

  const cashPercentage = pnl.totalValue > 0 ? (pnl.cashBalance / pnl.totalValue) * 100 : 0;

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-6 h-6" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white">Portfolio Overview</h1>
              <p className="text-slate-400 text-sm">{profile?.username}&apos;s Portfolio</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-900/30 rounded-lg">
                <DollarSign className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-slate-400 font-medium">Total Value</h3>
            </div>
            <p className="text-3xl font-bold text-white">${pnl.totalValue.toLocaleString()}</p>
            <p className="text-sm text-slate-500 mt-1">
              Initial: ${account.initial_balance.toLocaleString()}
            </p>
          </div>

          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className={`p-2 ${pnl.totalReturn >= 0 ? 'bg-green-900/30' : 'bg-red-900/30'} rounded-lg`}>
                {pnl.totalReturn >= 0 ? (
                  <TrendingUp className="w-6 h-6 text-green-400" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-red-400" />
                )}
              </div>
              <h3 className="text-slate-400 font-medium">Total Return</h3>
            </div>
            <p className={`text-3xl font-bold ${pnl.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {pnl.totalReturn >= 0 ? '+' : ''}${pnl.totalReturn.toLocaleString()}
            </p>
            <p className={`text-sm mt-1 ${pnl.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {pnl.totalReturnPercent >= 0 ? '+' : ''}{pnl.totalReturnPercent.toFixed(2)}%
            </p>
          </div>

          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-amber-900/30 rounded-lg">
                <BarChart2 className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-slate-400 font-medium">Unrealized P&L</h3>
            </div>
            <p className={`text-3xl font-bold ${pnl.unrealizedPnL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {pnl.unrealizedPnL >= 0 ? '+' : ''}${pnl.unrealizedPnL.toLocaleString()}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Open positions
            </p>
          </div>

          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-teal-900/30 rounded-lg">
                <PieChart className="w-6 h-6 text-teal-400" />
              </div>
              <h3 className="text-slate-400 font-medium">Realized P&L</h3>
            </div>
            <p className={`text-3xl font-bold ${pnl.realizedPnL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {pnl.realizedPnL >= 0 ? '+' : ''}${pnl.realizedPnL.toLocaleString()}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Closed trades
            </p>
          </div>
        </div>

        <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-8">
          <h3 className="text-lg font-semibold text-white mb-4">Cash Balance</h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-white">${pnl.cashBalance.toLocaleString()}</p>
              <p className="text-sm text-slate-400">{cashPercentage.toFixed(1)}% of portfolio</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-400">Holdings Value</p>
              <p className="text-xl font-semibold text-white">${pnl.holdingsValue.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {holdings.length > 0 && (
          <div className="mb-8">
            <PortfolioHeatmap
              holdings={holdings}
              securities={securities}
              cashBalance={pnl.cashBalance}
              totalValue={pnl.totalValue}
            />
          </div>
        )}

        <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-8">
          <h2 className="text-xl font-bold text-white mb-6">Asset Allocation</h2>
          <div className="space-y-4">
            {allocation.map((asset) => (
              <div key={asset.ticker}>
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <span className="font-medium text-white">{asset.ticker}</span>
                    <span className="text-slate-400 text-sm ml-2">{asset.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-white">${asset.value.toLocaleString()}</span>
                    <span className="text-slate-400 text-sm ml-2">
                      ({asset.percentage.toFixed(1)}%)
                    </span>
                  </div>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition-all"
                    style={{ width: `${asset.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
          <h2 className="text-xl font-bold text-white mb-6">Holdings Details</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-900/50 border-b border-slate-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">
                    Symbol
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">
                    Avg Cost
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">
                    Current Price
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">
                    Total Value
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">
                    Gain/Loss
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {holdings.map((holding) => {
                  const security = securities[holding.ticker];
                  const holdingPnL = calculateHoldingPnL(holding, security);

                  return (
                    <tr key={holding.id} className="hover:bg-slate-700/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="font-medium text-white">{holdingPnL.ticker}</div>
                          <div className="text-sm text-slate-400">
                            {holdingPnL.companyName}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-white">
                        {holdingPnL.quantity.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-white">
                        ${holdingPnL.averageCost.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-white">
                        ${holdingPnL.currentPrice.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-medium text-white">
                        ${holdingPnL.currentValue.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className={holdingPnL.unrealizedPnL >= 0 ? 'text-green-400' : 'text-red-400'}>
                          <div className="font-medium">
                            {holdingPnL.unrealizedPnL >= 0 ? '+' : ''}${holdingPnL.unrealizedPnL.toFixed(2)}
                          </div>
                          <div className="text-sm">
                            {holdingPnL.unrealizedPnLPercent >= 0 ? '+' : ''}{holdingPnL.unrealizedPnLPercent.toFixed(2)}%
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
