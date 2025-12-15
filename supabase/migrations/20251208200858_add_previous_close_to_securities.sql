/*
  # Add Previous Close Price to Securities

  ## Changes
  - Add `previous_close` column to securities table for day change calculations
  - This stores the previous trading day's closing price

  ## Purpose
  Enables accurate day change calculations by comparing current price against
  the previous day's closing price.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'securities' AND column_name = 'previous_close'
  ) THEN
    ALTER TABLE securities ADD COLUMN previous_close numeric(15, 4);
    
    UPDATE securities SET previous_close = current_price WHERE previous_close IS NULL;
  END IF;
END $$;