/*
  # Add initial_balance to accounts table

  ## Changes
  - Add initial_balance column to accounts table with default value of 10000.00
  - Set initial_balance to current balance for existing accounts
  
  ## Purpose
  This field is needed to calculate total returns and performance metrics
  for the leaderboard and portfolio tracking features.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accounts' AND column_name = 'initial_balance'
  ) THEN
    ALTER TABLE accounts ADD COLUMN initial_balance numeric(15, 2) DEFAULT 10000.00;
    
    UPDATE accounts SET initial_balance = balance WHERE initial_balance IS NULL;
  END IF;
END $$;