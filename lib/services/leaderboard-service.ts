import { supabase } from '../supabase/client';

export async function calculateUserStats(userId: string, accountId: string) {
  const { data: account } = await supabase
    .from('accounts')
    .select('*')
    .eq('id', accountId)
    .maybeSingle();

  if (!account) return null;

  const { data: holdings } = await supabase
    .from('holdings')
    .select('*')
    .eq('account_id', accountId);

  const { data: securities } = await supabase
    .from('securities')
    .select('*');

  const securitiesMap = securities?.reduce((acc, sec) => {
    acc[sec.ticker] = sec;
    return acc;
  }, {} as Record<string, any>) || {};

  const holdingsValue = holdings?.reduce((sum, h) => {
    const price = securitiesMap[h.ticker]?.current_price || h.average_cost;
    return sum + (h.quantity * price);
  }, 0) || 0;

  const totalValue = holdingsValue + account.balance;
  const totalReturn = totalValue - account.initial_balance;
  const returnPercentage = (totalReturn / account.initial_balance) * 100;

  return {
    user_id: userId,
    account_id: accountId,
    total_value: totalValue,
    total_return: totalReturn,
    return_percentage: returnPercentage
  };
}

export async function updateLeaderboardStats(period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'all_time') {
  const { data: accounts } = await supabase.from('accounts').select('id, user_id');

  if (!accounts) return;

  const allStats = [];
  for (const account of accounts) {
    const stats = await calculateUserStats(account.user_id, account.id);
    if (stats) {
      allStats.push(stats);
    }
  }

  allStats.sort((a, b) => b.return_percentage - a.return_percentage);

  for (let i = 0; i < allStats.length; i++) {
    const stats = allStats[i];
    await supabase.from('leaderboard_stats').upsert({
      user_id: stats.user_id,
      account_id: stats.account_id,
      total_value: stats.total_value,
      total_return: stats.total_return,
      return_percentage: stats.return_percentage,
      rank: i + 1,
      period,
      calculated_at: new Date().toISOString()
    }, {
      onConflict: 'user_id,account_id,period'
    });
  }

  return allStats;
}

export async function getLeaderboard(period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'all_time') {
  const { data } = await supabase
    .from('leaderboard_stats')
    .select(`
      *,
      profile:user_id (
        username,
        full_name
      )
    `)
    .eq('period', period)
    .order('rank', { ascending: true });

  return data || [];
}
