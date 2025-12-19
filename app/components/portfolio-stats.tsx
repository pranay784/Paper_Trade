'use client';

import { TrendingUp, TrendingDown, DollarSign, Percent } from 'lucide-react';
import { PortfolioStats } from '../types/dashboard';

interface PortfolioStatsProps {
  stats: PortfolioStats;
}

export default function PortfolioStatsComponent({ stats }: PortfolioStatsProps) {
  const isPositiveDay = stats.dayChange >= 0;
  const isPositiveTotal = stats.totalReturn >= 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <StatCard
        title="Portfolio Value"
        value={`$${stats.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        icon={<DollarSign className="w-5 h-5" />}
        iconBg="bg-blue-100"
        iconColor="text-blue-600"
      />

      <StatCard
        title="Today's Change"
        value={`${isPositiveDay ? '+' : ''}$${stats.dayChange.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        subtitle={`${isPositiveDay ? '+' : ''}${stats.dayChangePercent.toFixed(2)}%`}
        icon={isPositiveDay ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
        iconBg={isPositiveDay ? 'bg-green-100' : 'bg-red-100'}
        iconColor={isPositiveDay ? 'text-green-600' : 'text-red-600'}
        valueColor={isPositiveDay ? 'text-green-600' : 'text-red-600'}
      />

      <StatCard
        title="Total Return"
        value={`${isPositiveTotal ? '+' : ''}$${stats.totalReturn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        icon={<DollarSign className="w-5 h-5" />}
        iconBg={isPositiveTotal ? 'bg-green-100' : 'bg-red-100'}
        iconColor={isPositiveTotal ? 'text-green-600' : 'text-red-600'}
        valueColor={isPositiveTotal ? 'text-green-600' : 'text-red-600'}
      />

      <StatCard
        title="Total Return %"
        value={`${isPositiveTotal ? '+' : ''}${stats.totalReturnPercent.toFixed(2)}%`}
        icon={<Percent className="w-5 h-5" />}
        iconBg={isPositiveTotal ? 'bg-green-100' : 'bg-red-100'}
        iconColor={isPositiveTotal ? 'text-green-600' : 'text-red-600'}
        valueColor={isPositiveTotal ? 'text-green-600' : 'text-red-600'}
      />
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  valueColor?: string;
}

function StatCard({ title, value, subtitle, icon, iconBg, iconColor, valueColor }: StatCardProps) {
  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 hover:border-slate-600 transition-colors">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-400 mb-2">{title}</p>
          <p className={`text-2xl font-bold ${valueColor || 'text-white'}`}>{value}</p>
          {subtitle && <p className={`text-sm mt-1 ${valueColor || 'text-slate-400'}`}>{subtitle}</p>}
        </div>
        <div className={`${iconBg} ${iconColor} rounded-lg p-3`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
