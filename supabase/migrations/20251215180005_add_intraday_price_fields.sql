/*
  # Add Intraday Price Tracking Fields

  ## Changes
  - Add `day_open` column to securities table for tracking opening price
  - Add `day_high` column to securities table for tracking highest price of the day
  - Add `day_low` column to securities table for tracking lowest price of the day

  ## Purpose
  These fields enable tracking of intraday price movements and provide
  additional market data for the trading simulator.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'securities' AND column_name = 'day_open'
  ) THEN
    ALTER TABLE securities ADD COLUMN day_open numeric(15, 2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'securities' AND column_name = 'day_high'
  ) THEN
    ALTER TABLE securities ADD COLUMN day_high numeric(15, 2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'securities' AND column_name = 'day_low'
  ) THEN
    ALTER TABLE securities ADD COLUMN day_low numeric(15, 2);
  END IF;
END $$;

-- Initialize these fields with current prices for existing securities
UPDATE securities
SET 
  day_open = current_price,
  day_high = current_price,
  day_low = current_price
WHERE day_open IS NULL OR day_high IS NULL OR day_low IS NULL;