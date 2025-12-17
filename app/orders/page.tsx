'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Account, Transaction, Security } from '@/lib/supabase/types';
import Link from 'next/link';
import { ArrowLeft, X, Clock, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { MarketDataService } from '@/lib/services/market-data-service';

export default function OrdersPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [pendingOrders, setPendingOrders] = useState<Transaction[]>([]);
  const [securities, setSecurities] = useState<Record<string, Security>>({});
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && profile) {
      loadOrders();
    }
  }, [user, profile]);

  const loadOrders = async () => {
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

        const [ordersRes, securitiesRes] = await Promise.all([
          supabase
            .from('transactions')
            .select('*')
            .eq('account_id', accountData.id)
            .eq('status', 'PENDING')
            .order('created_at', { ascending: false }),
          supabase.from('securities').select('*')
        ]);

        if (ordersRes.data) setPendingOrders(ordersRes.data);
        if (securitiesRes.data) {
          const secMap = securitiesRes.data.reduce((acc, sec) => {
            acc[sec.ticker] = sec;
            return acc;
          }, {} as Record<string, Security>);
          setSecurities(secMap);
        }
      }
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      const { error } = await supabase
        .from('transactions')
        .update({ status: 'CANCELLED' })
        .eq('id', orderId);

      if (error) throw error;

      setPendingOrders(prev => prev.filter(o => o.id !== orderId));
    } catch (error) {
      console.error('Error cancelling order:', error);
    } finally {
      setCancellingId(null);
    }
  };

  const handleRefreshPrices = async () => {
    setIsRefreshing(true);
    try {
      await MarketDataService.updateMarketData();
      await loadOrders();
    } catch (error) {
      console.error('Error refreshing prices:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const getDistanceToLimit = (order: Transaction): { percent: number; direction: string } => {
    const security = securities[order.ticker];
    if (!security || !order.limit_price) return { percent: 0, direction: '' };

    const currentPrice = security.current_price;
    const limitPrice = order.limit_price;
    const percent = ((limitPrice - currentPrice) / currentPrice) * 100;

    if (order.transaction_type === 'BUY') {
      return { percent: Math.abs(percent), direction: percent <= 0 ? 'at target' : 'above' };
    } else {
      return { percent: Math.abs(percent), direction: percent >= 0 ? 'at target' : 'below' };
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading pending orders...</p>
        </div>
      </div>
    );
  }

  if (!user || !account) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-900">
                <ArrowLeft className="w-6 h-6" />
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Pending Orders</h1>
                <p className="text-gray-600 text-sm">{pendingOrders.length} active limit orders</p>
              </div>
            </div>
            <button
              onClick={handleRefreshPrices}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Refreshing...' : 'Refresh Prices'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {pendingOrders.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">No Pending Orders</h2>
            <p className="text-gray-600 mb-6">You don&apos;t have any active limit orders.</p>
            <Link
              href="/trade"
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              Place a Trade
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingOrders.map((order) => {
              const security = securities[order.ticker];
              const distance = getDistanceToLimit(order);
              const isClose = distance.percent <= 2;

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-lg shadow-sm p-6 border-l-4 ${
                    order.transaction_type === 'BUY' ? 'border-green-500' : 'border-red-500'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-xl font-bold text-gray-900">{order.ticker}</span>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            order.transaction_type === 'BUY'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {order.transaction_type}
                        </span>
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          LIMIT
                        </span>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500 block">Quantity</span>
                          <span className="font-semibold text-gray-900">{order.quantity.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">Limit Price</span>
                          <span className="font-semibold text-gray-900">${order.limit_price?.toFixed(2)}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">Current Price</span>
                          <span className="font-semibold text-gray-900">
                            ${security?.current_price.toFixed(2) || 'N/A'}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">Est. Total</span>
                          <span className="font-semibold text-gray-900">
                            ${order.net_amount.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        {order.transaction_type === 'BUY' ? (
                          <TrendingDown className={`w-4 h-4 ${isClose ? 'text-green-600' : 'text-gray-400'}`} />
                        ) : (
                          <TrendingUp className={`w-4 h-4 ${isClose ? 'text-green-600' : 'text-gray-400'}`} />
                        )}
                        <span className={`text-sm ${isClose ? 'text-green-600 font-medium' : 'text-gray-500'}`}>
                          {distance.direction === 'at target'
                            ? 'Price at target - will execute on next update'
                            : `${distance.percent.toFixed(1)}% ${distance.direction} limit price`}
                        </span>
                      </div>

                      <p className="text-xs text-gray-400 mt-2">
                        Created {new Date(order.created_at).toLocaleString()}
                      </p>
                    </div>

                    <button
                      onClick={() => handleCancelOrder(order.id)}
                      disabled={cancellingId === order.id}
                      className="ml-4 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                      title="Cancel order"
                    >
                      {cancellingId === order.id ? (
                        <div className="w-5 h-5 border-2 border-gray-300 border-t-red-600 rounded-full animate-spin" />
                      ) : (
                        <X className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-8 bg-blue-50 rounded-lg p-6">
          <h3 className="font-semibold text-blue-900 mb-2">How Limit Orders Work</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>Buy orders execute when the market price drops to or below your limit price</li>
            <li>Sell orders execute when the market price rises to or above your limit price</li>
            <li>Orders are checked every time market prices are refreshed</li>
            <li>Click &quot;Refresh Prices&quot; to manually check for execution</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
