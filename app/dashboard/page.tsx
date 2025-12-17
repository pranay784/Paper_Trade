'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import PortfolioStatsComponent from '../components/portfolio-stats';
import PerformanceChart from '../components/performance-chart';
import RecentTrades from '../components/recent-trades';
import HoldingsTable from '../components/holdings-table';
import MarketOverviewChart from '../components/market-overview-chart';
import MarketHeatmap from '../components/market-heatmap';
import { PortfolioStats, ChartDataPoint, Trade, Asset } from '../types/dashboard';
import { supabase } from '@/lib/supabase/client';
import { Account, Holding, Transaction, Security, DailySnapshot } from '@/lib/supabase/types';
import { calculatePortfolioPnL, calculateHoldingPnL, getSnapshotsForPeriod } from '@/lib/services/pnl-service';
import Link from 'next/link';
import { LogOut, TrendingUp, History, BarChart3, PieChart, RefreshCw, Clock } from 'lucide-react';
import { MarketDataService } from '@/lib/services/market-data-service';

export default function DashboardPage() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [securities, setSecurities] = useState<Record<string, Security>>({});
  const [snapshots, setSnapshots] = useState<DailySnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/login');
      } else if (!profile) {
        setLoading(false);
      }
    }
  }, [user, profile, authLoading, router]);

  useEffect(() => {
    if (user && profile) {
      loadDashboardData();
    }
  }, [user, profile]);

  useEffect(() => {
    MarketDataService.startAutoUpdate(async () => {
      setLastUpdate(new Date());
      await reloadSecurities();
    });

    return () => {
      MarketDataService.stopAutoUpdate();
    };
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

  const handleManualRefresh = async () => {
    setIsUpdating(true);
    try {
      await MarketDataService.updateMarketData();
      setLastUpdate(new Date());
      await reloadSecurities();
    } catch (error) {
      console.error('Error updating market data:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const loadDashboardData = async () => {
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

        const [holdingsRes, transactionsRes, securitiesRes, pendingRes] = await Promise.all([
          supabase.from('holdings').select('*').eq('account_id', accountData.id),
          supabase.from('transactions').select('*').eq('account_id', accountData.id).order('executed_at', { ascending: false }).limit(10),
          supabase.from('securities').select('*'),
          supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('account_id', accountData.id).eq('status', 'PENDING')
        ]);

        if (holdingsRes.data) setHoldings(holdingsRes.data);
        if (transactionsRes.data) setTransactions(transactionsRes.data);
        setPendingOrdersCount(pendingRes.count || 0);
        if (securitiesRes.data) {
          const secMap = securitiesRes.data.reduce((acc, sec) => {
            acc[sec.ticker] = sec;
            return acc;
          }, {} as Record<string, Security>);
          setSecurities(secMap);
        }

        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 30);
        const historicalSnapshots = await getSnapshotsForPeriod(
          accountData.id,
          startDate.toISOString().split('T')[0],
          endDate.toISOString().split('T')[0]
        );
        setSnapshots(historicalSnapshots);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Profile Not Found</h2>
            <p className="text-gray-600 mb-4">
              Your profile could not be loaded. This might happen if:
            </p>
            <ul className="text-left text-sm text-gray-600 mb-6 space-y-2">
              <li>• The database migrations haven&apos;t been run</li>
              <li>• Your account is still being set up</li>
              <li>• There&apos;s a configuration issue</li>
            </ul>
            <p className="text-gray-600 mb-6">
              Please try signing in again. If the problem persists, contact support.
            </p>
            <button
              onClick={handleSignOut}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Return to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Trading Account Not Found</h2>
            <p className="text-gray-600 mb-4">
              Your trading account could not be found. This might happen if:
            </p>
            <ul className="text-left text-sm text-gray-600 mb-6 space-y-2">
              <li>• Your account is still being created</li>
              <li>• The database trigger is not configured</li>
              <li>• There&apos;s a database setup issue</li>
            </ul>
            <div className="space-y-3">
              <button
                onClick={() => window.location.reload()}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Refresh Page
              </button>
              <button
                onClick={handleSignOut}
                className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const pnlSummary = calculatePortfolioPnL(account, holdings, securities);

  const stats: PortfolioStats = {
    totalValue: pnlSummary.totalValue,
    dayChange: pnlSummary.dayChange,
    dayChangePercent: pnlSummary.dayChangePercent,
    totalReturn: pnlSummary.totalReturn,
    totalReturnPercent: pnlSummary.totalReturnPercent,
  };

  const assets: Asset[] = holdings.map(h => {
    const security = securities[h.ticker];
    const holdingPnL = calculateHoldingPnL(h, security);

    return {
      symbol: holdingPnL.ticker,
      name: holdingPnL.companyName,
      quantity: holdingPnL.quantity,
      avgPrice: holdingPnL.averageCost,
      currentPrice: holdingPnL.currentPrice,
      value: holdingPnL.currentValue,
      change: holdingPnL.unrealizedPnL,
      changePercent: holdingPnL.unrealizedPnLPercent,
    };
  });

  const trades: Trade[] = transactions.map(t => ({
    id: t.id,
    symbol: t.ticker,
    type: t.transaction_type.toLowerCase() as 'buy' | 'sell',
    quantity: t.quantity,
    price: t.price,
    timestamp: new Date(t.executed_at),
    total: t.net_amount,
  }));

  const chartData: ChartDataPoint[] = snapshots.length > 0
    ? snapshots.map(s => ({ date: s.snapshot_date, value: s.total_value }))
    : [
        { date: 'Start', value: account.initial_balance },
        { date: 'Now', value: pnlSummary.totalValue },
      ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">AlphaTrack</h1>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-gray-600">Welcome back, {profile?.username || 'Trader'}</p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleManualRefresh}
                    disabled={isUpdating}
                    className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors disabled:opacity-50"
                    title="Refresh market data"
                  >
                    <RefreshCw className={`w-3 h-3 ${isUpdating ? 'animate-spin' : ''}`} />
                    {isUpdating ? 'Updating...' : 'Refresh Prices'}
                  </button>
                  {lastUpdate && (
                    <span className="text-xs text-gray-500">
                      Last updated: {lastUpdate.toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex gap-4 items-center">
              <Link
                href="/trade"
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <TrendingUp className="w-4 h-4" />
                New Trade
              </Link>
              <Link
                href="/portfolio"
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
              >
                <PieChart className="w-4 h-4" />
                Portfolio
              </Link>
              <Link
                href="/history"
                className="flex items-center gap-2 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors"
              >
                <History className="w-4 h-4" />
                History
              </Link>
              <Link
                href="/leaderboard"
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                Leaderboard
              </Link>
              <Link
                href="/orders"
                className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors relative"
              >
                <Clock className="w-4 h-4" />
                Orders
                {pendingOrdersCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 flex items-center justify-center rounded-full">
                    {pendingOrdersCount}
                  </span>
                )}
              </Link>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <PortfolioStatsComponent stats={stats} />
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            <PerformanceChart data={chartData} />
            {Object.keys(securities).length > 0 && (
              <MarketOverviewChart securities={Object.values(securities)} />
            )}
          </div>
          {Object.keys(securities).length > 0 && (
            <MarketHeatmap
              securities={Object.values(securities).map(s => ({
                ticker: s.ticker,
                company_name: s.company_name,
                current_price: s.current_price,
                previous_close: s.previous_close ?? s.current_price,
                changePercent: s.previous_close && s.previous_close > 0
                  ? ((s.current_price - s.previous_close) / s.previous_close) * 100
                  : 0
              }))}
            />
          )}
          <HoldingsTable assets={assets} />
          <RecentTrades trades={trades} />
        </div>
      </main>
    </div>
  );
}
