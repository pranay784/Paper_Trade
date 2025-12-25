export const HEAT_COLORS = {
  DEEP_RED: '#7f1d1d',
  RED: '#dc2626',
  LIGHT_RED: '#ef4444',
  NEUTRAL: '#3f3f46',
  LIGHT_GREEN: '#22c55e',
  GREEN: '#16a34a',
  DEEP_GREEN: '#14532d',
  CASH: '#1e40af',
};

export function getHeatMapColor(changePercent: number): string {
  if (changePercent <= -3) return HEAT_COLORS.DEEP_RED;
  if (changePercent <= -1) return HEAT_COLORS.RED;
  if (changePercent < 0) return HEAT_COLORS.LIGHT_RED;
  if (changePercent < 1) return HEAT_COLORS.NEUTRAL;
  if (changePercent < 3) return HEAT_COLORS.LIGHT_GREEN;
  if (changePercent < 5) return HEAT_COLORS.GREEN;
  return HEAT_COLORS.DEEP_GREEN;
}

export function getHeatMapTextColor(changePercent: number): string {
  const absChange = Math.abs(changePercent);
  if (absChange >= 3) return '#ffffff';
  if (absChange >= 1) return '#f1f5f9';
  return '#cbd5e1';
}

export function getSparklineColor(isPositive: boolean): { line: string; area: string } {
  return isPositive
    ? { line: '#22c55e', area: 'rgba(34, 197, 94, 0.2)' }
    : { line: '#ef4444', area: 'rgba(239, 68, 68, 0.2)' };
}

export function getCandleColors() {
  return {
    upColor: '#22c55e',
    downColor: '#ef4444',
    upBorderColor: '#16a34a',
    downBorderColor: '#dc2626',
    wickUpColor: '#22c55e',
    wickDownColor: '#ef4444',
  };
}
