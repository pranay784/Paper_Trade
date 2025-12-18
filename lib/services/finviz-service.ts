import { StockDetails } from '@/lib/types/finviz';

const FINVIZ_API_URL = process.env.NEXT_PUBLIC_FINVIZ_API_URL || 'http://localhost:8000';

const cache = new Map<string, { data: StockDetails; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000;

export class FinvizService {
  static async getStockDetails(ticker: string): Promise<StockDetails | null> {
    const normalizedTicker = ticker.toUpperCase().trim();

    const cached = cache.get(normalizedTicker);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data;
    }

    try {
      const response = await fetch(`${FINVIZ_API_URL}/stock/${normalizedTicker}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error(`Failed to fetch stock details for ${normalizedTicker}: ${response.status}`);
        return null;
      }

      const data: StockDetails = await response.json();

      cache.set(normalizedTicker, { data, timestamp: Date.now() });

      return data;
    } catch (error) {
      console.error(`Error fetching stock details for ${normalizedTicker}:`, error);
      return null;
    }
  }

  static clearCache(ticker?: string): void {
    if (ticker) {
      cache.delete(ticker.toUpperCase().trim());
    } else {
      cache.clear();
    }
  }

  static async isServiceAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${FINVIZ_API_URL}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

export async function getStockDetails(ticker: string): Promise<StockDetails | null> {
  return FinvizService.getStockDetails(ticker);
}
