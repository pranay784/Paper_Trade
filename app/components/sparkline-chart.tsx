// @ts-nocheck
'use client';

import { useMemo } from 'react';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';
import { generateSparklineData } from '@/lib/utils/simulate-ohlc';
import { getSparklineColor } from '@/lib/utils/chart-colors';

interface SparklineChartProps {
  currentPrice: number;
  previousClose: number;
  width?: number;
  height?: number;
}

export default function SparklineChart({
  currentPrice,
  previousClose,
  width = 80,
  height = 32,
}: SparklineChartProps) {
  const isPositive = currentPrice >= previousClose;
  const colors = getSparklineColor(isPositive);

  const data = useMemo(() => {
    return generateSparklineData(currentPrice, previousClose, 5);
  }, [currentPrice, previousClose]);

  const minValue = Math.min(...data.map(d => d.value));
  const maxValue = Math.max(...data.map(d => d.value));
  const padding = (maxValue - minValue) * 0.1;

  return (
    <div style={{ width, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id={`sparkGradient-${isPositive ? 'up' : 'down'}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.line} stopOpacity={0.3} />
              <stop offset="100%" stopColor={colors.line} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <YAxis
            domain={[minValue - padding, maxValue + padding]}
            hide
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={colors.line}
            strokeWidth={1.5}
            fill={`url(#sparkGradient-${isPositive ? 'up' : 'down'})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
