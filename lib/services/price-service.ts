import { supabase } from '../supabase/client';

export async function updateSecurityPrice(ticker: string, newPrice: number) {
  const { error } = await supabase
    .from('securities')
    .update({
      current_price: newPrice,
      last_updated: new Date().toISOString()
    })
    .eq('ticker', ticker);

  if (error) {
    console.error(`Error updating price for ${ticker}:`, error);
    throw error;
  }

  return true;
}

export async function bulkUpdatePrices(priceUpdates: { ticker: string; price: number }[]) {
  const updates = priceUpdates.map(({ ticker, price }) =>
    updateSecurityPrice(ticker, price)
  );

  return await Promise.all(updates);
}

export async function refreshAllPrices() {
  const { data: securities } = await supabase.from('securities').select('ticker, current_price');

  if (!securities) return;

  const updates = securities.map(sec => {
    const variation = (Math.random() - 0.5) * 0.02;
    const newPrice = sec.current_price * (1 + variation);
    return { ticker: sec.ticker, price: parseFloat(newPrice.toFixed(2)) };
  });

  return bulkUpdatePrices(updates);
}

export async function getLatestPrice(ticker: string): Promise<number | null> {
  const { data } = await supabase
    .from('securities')
    .select('current_price')
    .eq('ticker', ticker)
    .maybeSingle();

  return data?.current_price || null;
}
