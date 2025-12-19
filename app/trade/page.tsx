'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Account, Security } from '@/lib/supabase/types';
import Link from 'next/link';
import { ArrowLeft, Clock, Zap } from 'lucide-react';
import StockDetailsPanel from '../components/stock-details-panel';

export default function TradePage() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tickerFromUrl = searchParams.get('ticker');
  const [account, setAccount] = useState<Account | null>(null);
  const [securities, setSecurities] = useState<Security[]>([]);
  const [selectedSecurity, setSelectedSecurity] = useState<string>(tickerFromUrl || '');
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [quantity, setQuantity] = useState<string>('');
  const [price, setPrice] = useState<string>('');
  const [limitPrice, setLimitPrice] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && profile) {
      loadTradeData();
    }
  }, [user, profile]);

  useEffect(() => {
    if (tickerFromUrl && securities.length > 0) {
      const security = securities.find(s => s.ticker === tickerFromUrl);
      if (security) {
        setSelectedSecurity(tickerFromUrl);
        setPrice(security.current_price.toString());
      }
    }
  }, [tickerFromUrl, securities]);

  const loadTradeData = async () => {
    try {
      const [accountRes, securitiesRes] = await Promise.all([
        supabase.from('accounts').select('*').eq('user_id', profile!.id).maybeSingle(),
        supabase.from('securities').select('*').order('ticker')
      ]);

      if (accountRes.data) setAccount(accountRes.data);
      if (securitiesRes.data) setSecurities(securitiesRes.data);
    } catch (error) {
      console.error('Error loading trade data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSecurityChange = (ticker: string) => {
    setSelectedSecurity(ticker);
    const security = securities.find(s => s.ticker === ticker);
    if (security) {
      setPrice(security.current_price.toString());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const qty = parseFloat(quantity);
      const currentPrice = parseFloat(price);
      const targetLimitPrice = orderType === 'LIMIT' ? parseFloat(limitPrice) : null;

      if (isNaN(qty) || qty <= 0) {
        throw new Error('Invalid quantity');
      }

      if (isNaN(currentPrice) || currentPrice <= 0) {
        throw new Error('Invalid price');
      }

      if (orderType === 'LIMIT') {
        if (!targetLimitPrice || isNaN(targetLimitPrice) || targetLimitPrice <= 0) {
          throw new Error('Invalid limit price');
        }
        if (tradeType === 'BUY' && targetLimitPrice > currentPrice) {
          throw new Error('Buy limit price must be at or below current market price');
        }
        if (tradeType === 'SELL' && targetLimitPrice < currentPrice) {
          throw new Error('Sell limit price must be at or above current market price');
        }
      }

      const executionPrice = orderType === 'MARKET' ? currentPrice : targetLimitPrice!;
      const netAmount = qty * executionPrice;

      if (tradeType === 'BUY' && netAmount > (account?.balance || 0)) {
        throw new Error('Insufficient funds');
      }

      const { data: holding } = await supabase
        .from('holdings')
        .select('*')
        .eq('account_id', account!.id)
        .eq('ticker', selectedSecurity)
        .maybeSingle();

      if (tradeType === 'SELL') {
        if (!holding || holding.quantity < qty) {
          throw new Error('Insufficient shares to sell');
        }
      }

      if (orderType === 'LIMIT') {
        const { error: transactionError } = await supabase.from('transactions').insert({
          account_id: account!.id,
          ticker: selectedSecurity,
          transaction_type: tradeType,
          quantity: qty,
          price: currentPrice,
          limit_price: targetLimitPrice,
          net_amount: netAmount,
          fees: 0,
          order_type: 'LIMIT',
          status: 'PENDING'
        });

        if (transactionError) throw transactionError;

        setSuccess(`Limit order placed: ${tradeType} ${qty} ${selectedSecurity} at $${targetLimitPrice!.toFixed(2)}`);
        setQuantity('');
        setLimitPrice('');
        loadTradeData();
      } else {
        const { error: transactionError } = await supabase.from('transactions').insert({
          account_id: account!.id,
          ticker: selectedSecurity,
          transaction_type: tradeType,
          quantity: qty,
          price: currentPrice,
          net_amount: netAmount,
          fees: 0,
          order_type: 'MARKET',
          status: 'FILLED'
        });

        if (transactionError) throw transactionError;

        if (tradeType === 'BUY') {
          const newBalance = (account?.balance || 0) - netAmount;
          await supabase.from('accounts').update({ balance: newBalance }).eq('id', account!.id);

          if (holding) {
            const newQuantity = holding.quantity + qty;
            const newAvgCost = ((holding.quantity * holding.average_cost) + (qty * currentPrice)) / newQuantity;
            await supabase.from('holdings').update({
              quantity: newQuantity,
              average_cost: newAvgCost,
              updated_at: new Date().toISOString()
            }).eq('id', holding.id);
          } else {
            await supabase.from('holdings').insert({
              account_id: account!.id,
              ticker: selectedSecurity,
              quantity: qty,
              average_cost: currentPrice
            });
          }
        } else {
          const newBalance = (account?.balance || 0) + netAmount;
          await supabase.from('accounts').update({ balance: newBalance }).eq('id', account!.id);

          const newQuantity = holding!.quantity - qty;
          if (newQuantity === 0) {
            await supabase.from('holdings').delete().eq('id', holding!.id);
          } else {
            await supabase.from('holdings').update({
              quantity: newQuantity,
              updated_at: new Date().toISOString()
            }).eq('id', holding!.id);
          }
        }

        setSuccess(`Successfully ${tradeType === 'BUY' ? 'bought' : 'sold'} ${qty} shares of ${selectedSecurity}`);
        setQuantity('');
        loadTradeData();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to execute trade');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-400">Loading trade page...</p>
        </div>
      </div>
    );
  }

  if (!user || !account) {
    return null;
  }

  const effectivePrice = orderType === 'LIMIT' && limitPrice ? parseFloat(limitPrice) : parseFloat(price || '0');
  const totalCost = parseFloat(quantity || '0') * effectivePrice;

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-6 h-6" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white">Execute Trade</h1>
              <p className="text-slate-400 text-sm">Cash Balance: ${account.balance.toFixed(2)}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-slate-800 rounded-lg border border-slate-700 p-6">
          {error && (
            <div className="bg-red-900/30 border border-red-700 text-red-400 px-4 py-3 rounded-lg mb-6">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-green-900/30 border border-green-700 text-green-400 px-4 py-3 rounded-lg mb-6">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Order Type
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setOrderType('MARKET')}
                  className={`py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                    orderType === 'MARKET'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  Market
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('LIMIT')}
                  className={`py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                    orderType === 'LIMIT'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  Limit
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {orderType === 'MARKET'
                  ? 'Execute immediately at current market price'
                  : 'Set a target price - executes when market reaches your price'}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Trade Type
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setTradeType('BUY')}
                  className={`py-3 px-4 rounded-lg font-medium transition-colors ${
                    tradeType === 'BUY'
                      ? 'bg-green-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  Buy
                </button>
                <button
                  type="button"
                  onClick={() => setTradeType('SELL')}
                  className={`py-3 px-4 rounded-lg font-medium transition-colors ${
                    tradeType === 'SELL'
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  Sell
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="security" className="block text-sm font-medium text-slate-300 mb-2">
                Security
              </label>
              <select
                id="security"
                value={selectedSecurity}
                onChange={(e) => handleSecurityChange(e.target.value)}
                required
                className="w-full px-4 py-3 bg-slate-700 border border-slate-600 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select a security</option>
                {securities.map(sec => (
                  <option key={sec.ticker} value={sec.ticker}>
                    {sec.ticker} - {sec.company_name} (${sec.current_price.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quantity" className="block text-sm font-medium text-slate-300 mb-2">
                Quantity
              </label>
              <input
                id="quantity"
                type="number"
                step="0.0001"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className="w-full px-4 py-3 bg-slate-700 border border-slate-600 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="0"
              />
            </div>

            <div>
              <label htmlFor="price" className="block text-sm font-medium text-slate-300 mb-2">
                Current Market Price
              </label>
              <input
                id="price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                disabled={orderType === 'LIMIT'}
                className="w-full px-4 py-3 bg-slate-700 border border-slate-600 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-800 disabled:text-slate-500"
                placeholder="0.00"
              />
            </div>

            {orderType === 'LIMIT' && (
              <div>
                <label htmlFor="limitPrice" className="block text-sm font-medium text-slate-300 mb-2">
                  Limit Price
                </label>
                <input
                  id="limitPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  value={limitPrice}
                  onChange={(e) => setLimitPrice(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-slate-700 border border-slate-600 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={tradeType === 'BUY' ? 'Target buy price (at or below market)' : 'Target sell price (at or above market)'}
                />
                <p className="text-xs text-slate-400 mt-2">
                  {tradeType === 'BUY'
                    ? 'Order will execute when price drops to or below your limit'
                    : 'Order will execute when price rises to or above your limit'}
                </p>
              </div>
            )}

            <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Order Type:</span>
                <span className="font-medium text-white">{orderType === 'MARKET' ? 'Market Order' : 'Limit Order'}</span>
              </div>
              {orderType === 'LIMIT' && limitPrice && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Limit Price:</span>
                  <span className="font-medium text-white">${parseFloat(limitPrice).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-center text-lg font-semibold pt-2 border-t border-slate-700">
                <span className="text-white">{orderType === 'LIMIT' ? 'Est. Total:' : 'Total Cost:'}</span>
                <span className={tradeType === 'BUY' ? 'text-red-400' : 'text-green-400'}>
                  ${totalCost.toFixed(2)}
                </span>
              </div>
              {orderType === 'LIMIT' && (
                <p className="text-xs text-amber-400 mt-2">
                  This order will remain pending until market price reaches your limit.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedSecurity || !quantity || !price || (orderType === 'LIMIT' && !limitPrice)}
              className={`w-full py-3 rounded-lg font-medium transition-colors ${
                orderType === 'LIMIT'
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : tradeType === 'BUY'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-red-600 hover:bg-red-700'
              } text-white disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {submitting
                ? 'Processing...'
                : orderType === 'LIMIT'
                  ? `Place Limit Order - ${tradeType} ${selectedSecurity || 'Security'}`
                  : `${tradeType === 'BUY' ? 'Buy' : 'Sell'} ${selectedSecurity || 'Security'}`}
            </button>
          </form>
          </div>

          <div className="lg:col-span-1 space-y-6">
            {selectedSecurity ? (
              <StockDetailsPanel ticker={selectedSecurity} showFullDetails />
            ) : (
              <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 text-center">
                <p className="text-slate-400">Select a security to view details</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
