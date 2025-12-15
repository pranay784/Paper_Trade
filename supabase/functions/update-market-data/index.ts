import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.87.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function generateNormalRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function simulateGBMPrice(
  currentPrice: number,
  drift: number,
  volatility: number,
  timeStepMinutes: number = 1
): number {
  const dt = timeStepMinutes / (252 * 6.5 * 60);
  const randomShock = generateNormalRandom();
  const driftTerm = (drift - 0.5 * volatility * volatility) * dt;
  const diffusionTerm = volatility * Math.sqrt(dt) * randomShock;
  const priceMultiplier = Math.exp(driftTerm + diffusionTerm);

  return currentPrice * priceMultiplier;
}

async function isNewTradingDay(supabase: any): Promise<boolean> {
  const { data } = await supabase
    .from("securities")
    .select("last_updated")
    .limit(1)
    .maybeSingle();

  if (!data || !data.last_updated) return true;

  const lastUpdate = new Date(data.last_updated);
  const now = new Date();

  return lastUpdate.toDateString() !== now.toDateString();
}

interface ExecutedOrder {
  id: string;
  ticker: string;
  transaction_type: string;
  quantity: number;
  limit_price: number;
  executed_price: number;
}

async function executePendingOrders(supabase: any, priceMap: Record<string, number>): Promise<ExecutedOrder[]> {
  const executedOrders: ExecutedOrder[] = [];

  const { data: pendingOrders } = await supabase
    .from("transactions")
    .select("*, accounts!inner(id, balance)")
    .eq("status", "PENDING")
    .eq("order_type", "LIMIT");

  if (!pendingOrders || pendingOrders.length === 0) return executedOrders;

  for (const order of pendingOrders) {
    const currentPrice = priceMap[order.ticker];
    if (!currentPrice || !order.limit_price) continue;

    let shouldExecute = false;

    if (order.transaction_type === "BUY") {
      shouldExecute = currentPrice <= order.limit_price;
    } else if (order.transaction_type === "SELL") {
      shouldExecute = currentPrice >= order.limit_price;
    }

    if (!shouldExecute) continue;

    const executionPrice = order.limit_price;
    const netAmount = order.quantity * executionPrice;

    if (order.transaction_type === "BUY") {
      const accountBalance = parseFloat(order.accounts.balance);
      if (netAmount > accountBalance) continue;

      const { data: holding } = await supabase
        .from("holdings")
        .select("*")
        .eq("account_id", order.account_id)
        .eq("ticker", order.ticker)
        .maybeSingle();

      const newBalance = accountBalance - netAmount;
      await supabase
        .from("accounts")
        .update({ balance: newBalance })
        .eq("id", order.account_id);

      if (holding) {
        const newQuantity = holding.quantity + order.quantity;
        const newAvgCost = ((holding.quantity * holding.average_cost) + (order.quantity * executionPrice)) / newQuantity;
        await supabase
          .from("holdings")
          .update({ quantity: newQuantity, average_cost: newAvgCost, updated_at: new Date().toISOString() })
          .eq("id", holding.id);
      } else {
        await supabase
          .from("holdings")
          .insert({
            account_id: order.account_id,
            ticker: order.ticker,
            quantity: order.quantity,
            average_cost: executionPrice
          });
      }
    } else {
      const { data: holding } = await supabase
        .from("holdings")
        .select("*")
        .eq("account_id", order.account_id)
        .eq("ticker", order.ticker)
        .maybeSingle();

      if (!holding || holding.quantity < order.quantity) continue;

      const accountBalance = parseFloat(order.accounts.balance);
      const newBalance = accountBalance + netAmount;
      await supabase
        .from("accounts")
        .update({ balance: newBalance })
        .eq("id", order.account_id);

      const newQuantity = holding.quantity - order.quantity;
      if (newQuantity === 0) {
        await supabase.from("holdings").delete().eq("id", holding.id);
      } else {
        await supabase
          .from("holdings")
          .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
          .eq("id", holding.id);
      }
    }

    await supabase
      .from("transactions")
      .update({
        status: "FILLED",
        price: executionPrice,
        net_amount: netAmount,
        executed_at: new Date().toISOString()
      })
      .eq("id", order.id);

    executedOrders.push({
      id: order.id,
      ticker: order.ticker,
      transaction_type: order.transaction_type,
      quantity: order.quantity,
      limit_price: order.limit_price,
      executed_price: executionPrice
    });
  }

  return executedOrders;
}

async function createDailySnapshots(supabase: any) {
  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, user_id, balance, initial_balance, total_realized_pnl");

  if (!accounts) return;

  const today = new Date().toISOString().split('T')[0];

  for (const account of accounts) {
    const { data: holdings } = await supabase
      .from("holdings")
      .select("ticker, quantity, average_cost")
      .eq("account_id", account.id);

    const { data: securities } = await supabase
      .from("securities")
      .select("ticker, current_price, previous_close");

    const secMap = securities?.reduce((acc: any, sec: any) => {
      acc[sec.ticker] = sec;
      return acc;
    }, {}) || {};

    let holdingsValue = 0;
    let previousDayHoldingsValue = 0;
    let totalCost = 0;

    for (const holding of holdings || []) {
      const security = secMap[holding.ticker];
      if (security) {
        const currentValue = holding.quantity * security.current_price;
        const previousValue = holding.quantity * security.previous_close;
        const cost = holding.quantity * holding.average_cost;

        holdingsValue += currentValue;
        previousDayHoldingsValue += previousValue;
        totalCost += cost;
      }
    }

    const totalValue = holdingsValue + parseFloat(account.balance);
    const previousDayTotalValue = previousDayHoldingsValue + parseFloat(account.balance);
    const unrealizedPnL = holdingsValue - totalCost;
    const dayChange = totalValue - previousDayTotalValue;
    const dayChangePercent = previousDayTotalValue > 0
      ? (dayChange / previousDayTotalValue) * 100
      : 0;

    await supabase
      .from("daily_snapshots")
      .upsert({
        account_id: account.id,
        snapshot_date: today,
        total_value: totalValue,
        holdings_value: holdingsValue,
        cash_balance: parseFloat(account.balance),
        unrealized_pnl: unrealizedPnL,
        realized_pnl: parseFloat(account.total_realized_pnl),
        day_change: dayChange,
        day_change_percent: dayChangePercent,
      }, {
        onConflict: 'account_id,snapshot_date',
      });
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const isNewDay = await isNewTradingDay(supabase);

    if (isNewDay) {
      await createDailySnapshots(supabase);

      const { data: allSecurities } = await supabase
        .from("securities")
        .select("ticker, current_price");

      if (allSecurities) {
        for (const sec of allSecurities) {
          await supabase
            .from("securities")
            .update({ previous_close: sec.current_price })
            .eq("ticker", sec.ticker);
        }
      }
    }

    const { data: securities, error: fetchError } = await supabase
      .from("securities")
      .select("ticker, current_price, previous_close, day_high, day_low, day_open, annual_drift, annual_volatility")
      .order("ticker");

    if (fetchError) throw fetchError;

    const updates = [];
    const errors = [];

    for (const security of securities || []) {
      try {
        const drift = security.annual_drift || 0.10;
        const volatility = security.annual_volatility || 0.25;
        const currentPrice = security.current_price;

        if (!currentPrice || currentPrice === 0) {
          errors.push({ ticker: security.ticker, error: "Invalid current price" });
          continue;
        }

        const newPrice = simulateGBMPrice(currentPrice, drift, volatility, 1);

        const dayHigh = isNewDay ? newPrice : Math.max(security.day_high || newPrice, newPrice);
        const dayLow = isNewDay ? newPrice : Math.min(security.day_low || newPrice, newPrice);
        const dayOpen = isNewDay ? newPrice : (security.day_open || newPrice);

        const { error: updateError } = await supabase
          .from("securities")
          .update({
            current_price: newPrice,
            day_high: dayHigh,
            day_low: dayLow,
            day_open: dayOpen,
            last_updated: new Date().toISOString(),
          })
          .eq("ticker", security.ticker);

        if (updateError) {
          errors.push({ ticker: security.ticker, error: updateError.message });
        } else {
          const prevClose = security.previous_close || currentPrice;
          updates.push({
            ticker: security.ticker,
            price: newPrice,
            change: ((newPrice - prevClose) / prevClose * 100).toFixed(2) + "%",
          });
        }
      } catch (error) {
        errors.push({
          ticker: security.ticker,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    const priceMap: Record<string, number> = {};
    for (const update of updates) {
      priceMap[update.ticker] = update.price;
    }

    const executedOrders = await executePendingOrders(supabase, priceMap);

    return new Response(
      JSON.stringify({
        success: true,
        updated: updates.length,
        total: securities?.length || 0,
        updates,
        executedOrders: executedOrders.length > 0 ? executedOrders : undefined,
        errors: errors.length > 0 ? errors : undefined,
        newDay: isNewDay,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});