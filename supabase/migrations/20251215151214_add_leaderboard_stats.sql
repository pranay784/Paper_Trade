/*
  # Add Leaderboard Stats Table

  ## New Table
  
  ### `leaderboard_stats`
  Cached leaderboard calculations for performance rankings
  - `id` (uuid, primary key)
  - `user_id` (uuid, foreign key) - References profiles
  - `account_id` (uuid, foreign key) - References accounts
  - `total_value` (numeric) - Current portfolio value including cash and holdings
  - `total_return` (numeric) - Absolute profit/loss amount
  - `return_percentage` (numeric) - Percentage gain/loss
  - `rank` (integer) - User's current rank
  - `period` (text) - Ranking period: 'daily', 'weekly', 'monthly', 'all_time'
  - `calculated_at` (timestamptz) - Last calculation timestamp

  ## Security
  - Enable RLS
  - All authenticated users can view leaderboard stats
  - Users can only insert/update their own stats

  ## Indexes
  - Fast lookups by period and rank
  - Efficient user stat queries
*/

-- Create leaderboard_stats table
CREATE TABLE IF NOT EXISTS leaderboard_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  total_value numeric(15, 2) NOT NULL DEFAULT 0,
  total_return numeric(15, 2) NOT NULL DEFAULT 0,
  return_percentage numeric(10, 4) NOT NULL DEFAULT 0,
  rank integer,
  period text NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly', 'all_time')),
  calculated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, account_id, period)
);

ALTER TABLE leaderboard_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view leaderboard stats"
  ON leaderboard_stats FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own leaderboard stats"
  ON leaderboard_stats FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own leaderboard stats"
  ON leaderboard_stats FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_leaderboard_period_rank ON leaderboard_stats(period, rank);
CREATE INDEX IF NOT EXISTS idx_leaderboard_user_id ON leaderboard_stats(user_id);
CREATE INDEX IF NOT EXISTS idx_leaderboard_calculated_at ON leaderboard_stats(calculated_at DESC);