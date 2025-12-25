export interface SparklinePoint {
  time: number;
  value: number;
}

export interface OHLCPoint {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export function generateSparklineData(
  currentPrice: number,
  previousClose: number,
  days: number = 5
): SparklinePoint[] {
  const data: SparklinePoint[] = [];
  const volatility = 0.015;

  const startPrice = previousClose * (1 - (Math.random() * 0.02 - 0.01));
  const endPrice = currentPrice;
  const priceRange = endPrice - startPrice;
  const pointsPerDay = 4;
  const totalPoints = days * pointsPerDay;

  for (let i = 0; i <= totalPoints; i++) {
    const progress = i / totalPoints;
    const trendPrice = startPrice + priceRange * progress;
    const noise = (Math.random() - 0.5) * volatility * trendPrice;
    const dampening = 1 - Math.pow(progress - 0.5, 2) * 2;
    const price = trendPrice + noise * dampening;

    data.push({
      time: i,
      value: Math.max(price, 0.01),
    });
  }

  if (data.length > 0) {
    data[data.length - 1].value = currentPrice;
  }

  return data;
}

export function generateCandlestickData(
  currentPrice: number,
  previousClose: number,
  days: number = 30
): OHLCPoint[] {
  const data: OHLCPoint[] = [];
  const volatility = 0.02;

  const totalChange = currentPrice - previousClose;
  const dailyDrift = totalChange / days;

  let price = previousClose - dailyDrift * (days - 1);
  const today = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];

    const dayVolatility = volatility * (0.5 + Math.random());
    const open = price;
    const randomMove = (Math.random() - 0.5) * 2 * dayVolatility * price;
    const drift = dailyDrift + (Math.random() - 0.5) * dailyDrift * 0.5;
    const close = price + drift + randomMove;

    const high = Math.max(open, close) * (1 + Math.random() * dayVolatility * 0.5);
    const low = Math.min(open, close) * (1 - Math.random() * dayVolatility * 0.5);

    const avgVolume = 1000000;
    const volume = Math.floor(avgVolume * (0.5 + Math.random()));

    data.push({
      time: dateStr,
      open: Math.max(open, 0.01),
      high: Math.max(high, 0.01),
      low: Math.max(low, 0.01),
      close: Math.max(close, 0.01),
      volume,
    });

    price = close;
  }

  if (data.length > 0) {
    const lastCandle = data[data.length - 1];
    lastCandle.close = currentPrice;
    lastCandle.high = Math.max(lastCandle.high, currentPrice);
    lastCandle.low = Math.min(lastCandle.low, currentPrice);
  }

  return data;
}

export function generateIntradayData(
  currentPrice: number,
  openPrice: number,
  highPrice: number,
  lowPrice: number,
  hours: number = 6.5
): SparklinePoint[] {
  const data: SparklinePoint[] = [];
  const pointsPerHour = 12;
  const totalPoints = Math.floor(hours * pointsPerHour);

  const priceRange = highPrice - lowPrice;
  let price = openPrice;

  for (let i = 0; i <= totalPoints; i++) {
    const progress = i / totalPoints;

    const noise = (Math.random() - 0.5) * priceRange * 0.1;
    const targetPrice = openPrice + (currentPrice - openPrice) * progress;
    price = price + (targetPrice - price) * 0.3 + noise;

    price = Math.max(lowPrice, Math.min(highPrice, price));

    data.push({
      time: i,
      value: price,
    });
  }

  if (data.length > 0) {
    data[data.length - 1].value = currentPrice;
  }

  return data;
}
