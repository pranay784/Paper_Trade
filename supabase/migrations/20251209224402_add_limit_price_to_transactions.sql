/*
  # Add Limit Price to Transactions

  1. Schema Changes
    - Add `limit_price` column to `transactions` table
      - Nullable decimal field to store the target price for limit orders
      - Only populated when order_type is 'LIMIT'
    - Add `order_type` column if it doesn't exist
      - Defaults to 'MARKET' for backwards compatibility

  2. Notes
    - Existing transactions will have NULL limit_price (market orders)
    - New limit orders will store the user's target execution price
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'limit_price'
  ) THEN
    ALTER TABLE transactions ADD COLUMN limit_price decimal(15, 2) DEFAULT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'order_type'
  ) THEN
    ALTER TABLE transactions ADD COLUMN order_type text DEFAULT 'MARKET';
  END IF;
END $$;

COMMENT ON COLUMN transactions.limit_price IS 'Target execution price for limit orders. NULL for market orders.';
COMMENT ON COLUMN transactions.order_type IS 'Type of order: MARKET or LIMIT';