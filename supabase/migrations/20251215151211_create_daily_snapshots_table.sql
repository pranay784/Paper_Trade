/*
  # Create Daily Snapshots Table for Historical P&L Tracking

  ## New Table: `daily_snapshots`
  Stores end-of-day portfolio values for performance tracking and charts.

  ### Columns
  - `id` (uuid, primary key)
  - `account_id` (uuid, foreign key) - References accounts
  - `snapshot_date` (date) - The date of the snapshot
  - `total_value` (numeric) - Total portfolio value (holdings + cash)
  - `holdings_value` (numeric) - Total value of all holdings
  - `cash_balance` (numeric) - Cash balance at end of day
  - `unrealized_pnl` (numeric) - Unrealized P&L from open positions
  - `realized_pnl` (numeric) - Cumulative realized P&L to date
  - `day_change` (numeric) - Change from previous day
  - `day_change_percent` (numeric) - Percentage change from previous day
  - `created_at` (timestamptz) - Record creation timestamp

  ## Security
  - Enable RLS
  - Users can view only their own snapshots
  - Users can insert/update only their own snapshots

  ## Indexes
  - Fast lookups by account and date
*/

CREATE TABLE IF NOT EXISTS daily_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  total_value numeric(15, 2) NOT NULL DEFAULT 0,
  holdings_value numeric(15, 2) NOT NULL DEFAULT 0,
  cash_balance numeric(15, 2) NOT NULL DEFAULT 0,
  unrealized_pnl numeric(15, 2) NOT NULL DEFAULT 0,
  realized_pnl numeric(15, 2) NOT NULL DEFAULT 0,
  day_change numeric(15, 2) NOT NULL DEFAULT 0,
  day_change_percent numeric(10, 4) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(account_id, snapshot_date)
);

ALTER TABLE daily_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own snapshots"
  ON daily_snapshots FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = daily_snapshots.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own snapshots"
  ON daily_snapshots FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = daily_snapshots.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own snapshots"
  ON daily_snapshots FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = daily_snapshots.account_id
      AND accounts.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = daily_snapshots.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_daily_snapshots_account_date ON daily_snapshots(account_id, snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_snapshots_date ON daily_snapshots(snapshot_date DESC);