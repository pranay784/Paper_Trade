const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export interface MarketDataUpdate {
  ticker: string;
  price: number;
  change: string;
}

export interface MarketDataResponse {
  success: boolean;
  updated: number;
  total: number;
  updates: MarketDataUpdate[];
  errors?: Array<{ ticker: string; error: string }>;
  timestamp: string;
}

export class MarketDataService {
  private static updateInterval: NodeJS.Timeout | null = null;
  private static lastUpdate: Date | null = null;

  static async updateMarketData(): Promise<MarketDataResponse> {
    try {
      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/update-market-data`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to update market data: ${response.statusText}`);
      }

      const data = await response.json();
      this.lastUpdate = new Date();
      return data;
    } catch (error) {
      console.error('Error updating market data:', error);
      throw error;
    }
  }

  static startAutoUpdate(callback?: (data: MarketDataResponse) => void) {
    this.updateMarketData()
      .then((data) => {
        console.log('Initial market data update:', data);
        callback?.(data);
      })
      .catch(console.error);

    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    this.updateInterval = setInterval(() => {
      this.updateMarketData()
        .then((data) => {
          console.log('Scheduled market data update:', data);
          callback?.(data);
        })
        .catch(console.error);
    }, 60 * 1000);
  }

  static stopAutoUpdate() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  static getLastUpdateTime(): Date | null {
    return this.lastUpdate;
  }

  static getNextUpdateTime(): Date | null {
    if (!this.lastUpdate) return null;
    const next = new Date(this.lastUpdate);
    next.setMinutes(next.getMinutes() + 1);
    return next;
  }
}
