'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Holding, Security } from '@/lib/supabase/types';
import { calculateHoldingPnL } from '@/lib/services/pnl-service';
import { getHeatMapColor, getHeatMapTextColor, HEAT_COLORS } from '@/lib/utils/chart-colors';

interface PortfolioHeatmapProps {
  holdings: Holding[];
  securities: Record<string, Security>;
  cashBalance: number;
  totalValue: number;
  compact?: boolean;
}

interface HeatmapTile {
  id: string;
  ticker: string;
  companyName: string;
  value: number;
  percentage: number;
  changePercent: number;
  change: number;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  isCash?: boolean;
}

function squarify(
  items: HeatmapTile[],
  containerWidth: number,
  containerHeight: number
): (HeatmapTile & { x: number; y: number; width: number; height: number })[] {
  if (items.length === 0) return [];

  const totalValue = items.reduce((sum, item) => sum + item.value, 0);
  if (totalValue === 0) return [];

  const sortedItems = [...items].sort((a, b) => b.value - a.value);
  const result: (HeatmapTile & { x: number; y: number; width: number; height: number })[] = [];

  let x = 0;
  let y = 0;
  let remainingWidth = containerWidth;
  let remainingHeight = containerHeight;
  let remainingValue = totalValue;

  for (let i = 0; i < sortedItems.length; i++) {
    const item = sortedItems[i];
    const itemRatio = item.value / remainingValue;

    let itemWidth: number;
    let itemHeight: number;

    if (remainingWidth >= remainingHeight) {
      itemWidth = remainingWidth * itemRatio;
      itemHeight = remainingHeight;

      if (i < sortedItems.length - 1 && itemRatio > 0.4) {
        itemWidth = remainingWidth * Math.min(itemRatio * 1.2, 0.6);
        itemHeight = remainingHeight;
      }
    } else {
      itemWidth = remainingWidth;
      itemHeight = remainingHeight * itemRatio;

      if (i < sortedItems.length - 1 && itemRatio > 0.4) {
        itemWidth = remainingWidth;
        itemHeight = remainingHeight * Math.min(itemRatio * 1.2, 0.6);
      }
    }

    itemWidth = Math.max(itemWidth, 60);
    itemHeight = Math.max(itemHeight, 40);

    result.push({
      ...item,
      x,
      y,
      width: Math.min(itemWidth, remainingWidth),
      height: Math.min(itemHeight, remainingHeight),
    });

    if (remainingWidth >= remainingHeight) {
      x += itemWidth;
      remainingWidth -= itemWidth;
    } else {
      y += itemHeight;
      remainingHeight -= itemHeight;
    }

    remainingValue -= item.value;

    if (remainingWidth < 60 || remainingHeight < 40) {
      break;
    }
  }

  return result;
}

export default function PortfolioHeatmap({
  holdings,
  securities,
  cashBalance,
  totalValue,
  compact = false,
}: PortfolioHeatmapProps) {
  const [hoveredTile, setHoveredTile] = useState<string | null>(null);

  const tiles = useMemo(() => {
    const holdingTiles: HeatmapTile[] = holdings.map((holding) => {
      const security = securities[holding.ticker];
      const pnl = calculateHoldingPnL(holding, security);

      return {
        id: holding.id,
        ticker: pnl.ticker,
        companyName: pnl.companyName,
        value: pnl.currentValue,
        percentage: totalValue > 0 ? (pnl.currentValue / totalValue) * 100 : 0,
        changePercent: pnl.dayChangePercent,
        change: pnl.dayChange,
        quantity: pnl.quantity,
        avgCost: pnl.averageCost,
        currentPrice: pnl.currentPrice,
      };
    });

    if (cashBalance > 0) {
      holdingTiles.push({
        id: 'cash',
        ticker: 'CASH',
        companyName: 'Cash Balance',
        value: cashBalance,
        percentage: totalValue > 0 ? (cashBalance / totalValue) * 100 : 0,
        changePercent: 0,
        change: 0,
        quantity: 0,
        avgCost: 0,
        currentPrice: 0,
        isCash: true,
      });
    }

    return holdingTiles.filter((t) => t.value > 0);
  }, [holdings, securities, cashBalance, totalValue]);

  const containerHeight = compact ? 200 : 320;
  const layoutTiles = squarify(tiles, 100, 100);

  if (tiles.length === 0) {
    return (
      <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Portfolio Heat Map</h2>
        <div className="flex items-center justify-center h-40 text-slate-400">
          No holdings to display
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">Portfolio Heat Map</h2>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: HEAT_COLORS.DEEP_RED }} />
            <span>-3%</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: HEAT_COLORS.NEUTRAL }} />
            <span>0%</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: HEAT_COLORS.DEEP_GREEN }} />
            <span>+3%</span>
          </div>
        </div>
      </div>

      <div
        className="relative rounded-lg overflow-hidden"
        style={{ height: containerHeight }}
      >
        {layoutTiles.map((tile) => {
          const bgColor = tile.isCash ? HEAT_COLORS.CASH : getHeatMapColor(tile.changePercent);
          const textColor = getHeatMapTextColor(tile.changePercent);
          const isHovered = hoveredTile === tile.id;
          const showDetails = tile.width > 15 && tile.height > 12;

          return (
            <Link
              key={tile.id}
              href={tile.isCash ? '/trade' : `/stock/${tile.ticker}`}
              className="absolute transition-all duration-150 cursor-pointer"
              style={{
                left: `${tile.x}%`,
                top: `${tile.y}%`,
                width: `${tile.width}%`,
                height: `${tile.height}%`,
                backgroundColor: bgColor,
                transform: isHovered ? 'scale(1.02)' : 'scale(1)',
                zIndex: isHovered ? 10 : 1,
                boxShadow: isHovered ? '0 4px 20px rgba(0,0,0,0.4)' : 'none',
              }}
              onMouseEnter={() => setHoveredTile(tile.id)}
              onMouseLeave={() => setHoveredTile(null)}
            >
              <div
                className="absolute inset-[1px] flex flex-col items-center justify-center p-1 rounded-sm"
                style={{ backgroundColor: bgColor }}
              >
                <span
                  className="font-bold text-center leading-tight"
                  style={{
                    color: textColor,
                    fontSize: compact ? '0.75rem' : tile.percentage > 20 ? '1.25rem' : tile.percentage > 10 ? '1rem' : '0.875rem',
                  }}
                >
                  {tile.ticker}
                </span>
                {showDetails && !compact && (
                  <>
                    <span
                      className="text-xs font-medium"
                      style={{ color: textColor, opacity: 0.9 }}
                    >
                      {tile.changePercent >= 0 ? '+' : ''}{tile.changePercent.toFixed(2)}%
                    </span>
                    {tile.percentage > 15 && (
                      <span
                        className="text-xs mt-0.5"
                        style={{ color: textColor, opacity: 0.7 }}
                      >
                        {tile.percentage.toFixed(1)}%
                      </span>
                    )}
                  </>
                )}
              </div>

              {isHovered && (
                <div
                  className="absolute z-20 bg-slate-900 border border-slate-600 rounded-lg p-3 shadow-xl whitespace-nowrap"
                  style={{
                    bottom: '100%',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    marginBottom: '8px',
                  }}
                >
                  <div className="text-white font-semibold">{tile.ticker}</div>
                  <div className="text-slate-400 text-xs mb-2">{tile.companyName}</div>
                  {!tile.isCash ? (
                    <>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                        <span className="text-slate-400">Quantity:</span>
                        <span className="text-white text-right">{tile.quantity.toLocaleString()}</span>
                        <span className="text-slate-400">Avg Cost:</span>
                        <span className="text-white text-right">${tile.avgCost.toFixed(2)}</span>
                        <span className="text-slate-400">Price:</span>
                        <span className="text-white text-right">${tile.currentPrice.toFixed(2)}</span>
                        <span className="text-slate-400">Value:</span>
                        <span className="text-white text-right">${tile.value.toLocaleString()}</span>
                        <span className="text-slate-400">Day Change:</span>
                        <span className={`text-right ${tile.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {tile.change >= 0 ? '+' : ''}${tile.change.toFixed(2)} ({tile.changePercent >= 0 ? '+' : ''}{tile.changePercent.toFixed(2)}%)
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="text-white text-sm">
                      ${tile.value.toLocaleString()}
                    </div>
                  )}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
