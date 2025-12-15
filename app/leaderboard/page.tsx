'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { getLeaderboard, updateLeaderboardStats } from '@/lib/services/leaderboard-service';
import Link from 'next/link';
import { ArrowLeft, Trophy, Medal, Award, RefreshCw } from 'lucide-react';

interface LeaderboardEntry {
  id: string;
  user_id: string;
  account_id: string;
  total_value: number;
  total_return: number;
  return_percentage: number;
  rank: number;
  period: string;
  calculated_at: string;
  profile?: {
    username: string;
    full_name: string;
  };
}

export default function LeaderboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'all_time'>('all_time');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadLeaderboard();
    }
  }, [user, period]);

  const loadLeaderboard = async () => {
    try {
      const data = await getLeaderboard(period);
      setLeaderboard(data as LeaderboardEntry[]);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await updateLeaderboardStats(period);
      await loadLeaderboard();
    } catch (error) {
      console.error('Error refreshing leaderboard:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="w-6 h-6 text-yellow-500" />;
      case 2:
        return <Medal className="w-6 h-6 text-gray-400" />;
      case 3:
        return <Award className="w-6 h-6 text-amber-700" />;
      default:
        return <span className="text-gray-500 font-bold">{rank}</span>;
    }
  };

  const getRankBg = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-50 to-yellow-100 border-yellow-300';
      case 2:
        return 'bg-gradient-to-r from-gray-50 to-gray-100 border-gray-300';
      case 3:
        return 'bg-gradient-to-r from-amber-50 to-amber-100 border-amber-300';
      default:
        return 'bg-white border-gray-200';
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading leaderboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const userEntry = leaderboard.find(entry => entry.user_id === user.id);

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
                <h1 className="text-2xl font-bold text-gray-900">Leaderboard</h1>
                <p className="text-gray-600 text-sm">Top performing traders</p>
              </div>
            </div>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <div className="flex gap-2 bg-white rounded-lg p-2 shadow-sm">
            {(['all_time', 'monthly', 'weekly', 'daily'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                  period === p
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {p === 'all_time' ? 'All Time' : p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {userEntry && (
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg shadow-lg p-6 mb-6 text-white">
            <h2 className="text-lg font-semibold mb-2">Your Rank</h2>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="bg-white bg-opacity-20 rounded-full w-12 h-12 flex items-center justify-center">
                  <span className="text-2xl font-bold">#{userEntry.rank}</span>
                </div>
                <div>
                  <p className="text-2xl font-bold">{userEntry.return_percentage.toFixed(2)}%</p>
                  <p className="text-blue-100">Total Return</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">${userEntry.total_value.toLocaleString()}</p>
                <p className="text-blue-100">Portfolio Value</p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {leaderboard.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm p-8 text-center">
              <p className="text-gray-500">No leaderboard data available yet</p>
              <button
                onClick={handleRefresh}
                className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Calculate Rankings
              </button>
            </div>
          ) : (
            leaderboard.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-lg border-2 p-4 transition-all ${getRankBg(entry.rank)}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 flex items-center justify-center">
                      {getRankIcon(entry.rank)}
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg text-gray-900">
                        {entry.profile?.username || 'Anonymous Trader'}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {entry.profile?.full_name || 'Trader'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-8">
                    <div className="text-right">
                      <p className="text-sm text-gray-600">Return</p>
                      <p
                        className={`text-lg font-bold ${
                          entry.return_percentage >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {entry.return_percentage >= 0 ? '+' : ''}
                        {entry.return_percentage.toFixed(2)}%
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm text-gray-600">Profit/Loss</p>
                      <p
                        className={`text-lg font-bold ${
                          entry.total_return >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {entry.total_return >= 0 ? '+' : ''}$
                        {entry.total_return.toLocaleString()}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm text-gray-600">Portfolio Value</p>
                      <p className="text-lg font-bold text-gray-900">
                        ${entry.total_value.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
