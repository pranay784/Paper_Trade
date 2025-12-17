'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Account, Holding, Security } from '@/lib/supabase/types';
import { calculatePortfolioPnL, calculateHoldingPnL, PnLSummary } from '@/lib/services/pnl-service';
import Link from 'next/link';
import { ArrowLeft, TrendingUp, TrendingDown, DollarSign, PieChart, BarChart2 } from 'lucide-react';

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
        .order('created_at', { ascending: true })
        .limit(1)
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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading portfolio...</p>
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
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-gray-600 hover:text-gray-900">
              <ArrowLeft className="w-6 h-6" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Portfolio Overview</h1>
              <p className="text-gray-600 text-sm">{profile?.username}&apos;s Portfolio</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-gray-600 font-medium">Total Value</h3>
            </div>
            <p className="text-3xl font-bold text-gray-900">${pnl.totalValue.toLocaleString()}</p>
            <p className="text-sm text-gray-500 mt-1">
              Initial: ${account.initial_balance.toLocaleString()}
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className={`p-2 ${pnl.totalReturn >= 0 ? 'bg-green-100' : 'bg-red-100'} rounded-lg`}>
                {pnl.totalReturn >= 0 ? (
                  <TrendingUp className="w-6 h-6 text-green-600" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-red-600" />
                )}
              </div>
              <h3 className="text-gray-600 font-medium">Total Return</h3>
            </div>
            <p className={`text-3xl font-bold ${pnl.totalReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {pnl.totalReturn >= 0 ? '+' : ''}${pnl.totalReturn.toLocaleString()}
            </p>
            <p className={`text-sm mt-1 ${pnl.totalReturnPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {pnl.totalReturnPercent >= 0 ? '+' : ''}{pnl.totalReturnPercent.toFixed(2)}%
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-amber-100 rounded-lg">
                <BarChart2 className="w-6 h-6 text-amber-600" />
              </div>
              <h3 className="text-gray-600 font-medium">Unrealized P&L</h3>
            </div>
            <p className={`text-3xl font-bold ${pnl.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {pnl.unrealizedPnL >= 0 ? '+' : ''}${pnl.unrealizedPnL.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Open positions
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-teal-100 rounded-lg">
                <PieChart className="w-6 h-6 text-teal-600" />
              </div>
              <h3 className="text-gray-600 font-medium">Realized P&L</h3>
            </div>
            <p className={`text-3xl font-bold ${pnl.realizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {pnl.realizedPnL >= 0 ? '+' : ''}${pnl.realizedPnL.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Closed trades
            </p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Cash Balance</h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-gray-900">${pnl.cashBalance.toLocaleString()}</p>
              <p className="text-sm text-gray-500">{cashPercentage.toFixed(1)}% of portfolio</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Holdings Value</p>
              <p className="text-xl font-semibold text-gray-900">${pnl.holdingsValue.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Asset Allocation</h2>
          <div className="space-y-4">
            {allocation.map((asset) => (
              <div key={asset.ticker}>
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <span className="font-medium text-gray-900">{asset.ticker}</span>
                    <span className="text-gray-500 text-sm ml-2">{asset.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-gray-900">${asset.value.toLocaleString()}</span>
                    <span className="text-gray-500 text-sm ml-2">
                      ({asset.percentage.toFixed(1)}%)
                    </span>
                  </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${asset.percentage}%` }}
                  />
                </div>
              </div>
            ))}

            </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Holdings Details</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Symbol
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Avg Cost
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Current Price
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Total Value
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Gain/Loss
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {holdings.map((holding) => {
                  const security = securities[holding.ticker];
                  const holdingPnL = calculateHoldingPnL(holding, security);

                  return (
                    <tr key={holding.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="font-medium text-gray-900">{holdingPnL.ticker}</div>
                          <div className="text-sm text-gray-500">
                            {holdingPnL.companyName}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900">
                        {holdingPnL.quantity.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900">
                        ${holdingPnL.averageCost.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900">
                        ${holdingPnL.currentPrice.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-medium text-gray-900">
                        ${holdingPnL.currentValue.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className={holdingPnL.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}>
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
