/*
  # Add Realized P&L Tracking

  ## Changes to `transactions` table
  - Add `cost_basis` column - The average cost at time of sale (for SELL transactions)
  - Add `realized_pnl` column - The profit/loss realized from the sale

  ## Changes to `accounts` table
  - Add `total_realized_pnl` column - Cumulative realized P&L for quick access

  ## Purpose
  Track realized gains/losses when positions are sold, enabling:
  - Complete P&L reporting (unrealized + realized)
  - Performance attribution
  - Tax reporting readiness
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'cost_basis'
  ) THEN
    ALTER TABLE transactions ADD COLUMN cost_basis numeric(15, 4);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'realized_pnl'
  ) THEN
    ALTER TABLE transactions ADD COLUMN realized_pnl numeric(15, 2) DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accounts' AND column_name = 'total_realized_pnl'
  ) THEN
    ALTER TABLE accounts ADD COLUMN total_realized_pnl numeric(15, 2) DEFAULT 0;
  END IF;
END $$;