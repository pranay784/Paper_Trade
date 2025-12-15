/*
  # Add Volatility Parameters to Securities Table

  ## Changes
  - Add `annual_drift` column for GBM drift parameter (expected annual return rate)
  - Add `annual_volatility` column for GBM volatility parameter (standard deviation of returns)
  - Set reasonable default values for stock price simulation

  ## Purpose
  Enables Geometric Brownian Motion (GBM) price simulation with realistic volatility.
  The drift represents expected annual return, and volatility represents the standard
  deviation of returns (annualized).

  ## Default Values
  - annual_drift: 0.10 (10% expected annual return)
  - annual_volatility: 0.25 (25% annualized volatility, typical for stocks)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'securities' AND column_name = 'annual_drift'
  ) THEN
    ALTER TABLE securities ADD COLUMN annual_drift numeric(10, 6) DEFAULT 0.10;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'securities' AND column_name = 'annual_volatility'
  ) THEN
    ALTER TABLE securities ADD COLUMN annual_volatility numeric(10, 6) DEFAULT 0.25;
  END IF;
END $$;