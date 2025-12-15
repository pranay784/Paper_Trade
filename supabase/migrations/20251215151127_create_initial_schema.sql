/*
  # Initial Database Schema for AlphaTrack Trading Platform

  ## Overview
  This migration creates the complete database schema for a paper trading platform,
  including user profiles, trading accounts, holdings, transactions, and securities.

  ## Tables Created

  ### 1. profiles
  User profile information linked to Supabase auth
  - `id` (uuid, primary key) - References auth.users
  - `username` (text) - Display name
  - `full_name` (text) - Full name
  - `created_at` (timestamptz) - Account creation time
  - `updated_at` (timestamptz) - Last update time

  ### 2. accounts
  Trading accounts for each user
  - `id` (uuid, primary key)
  - `user_id` (uuid) - References profiles
  - `account_number` (text) - Unique account identifier
  - `account_type` (text) - Type of account (PAPER, LIVE)
  - `balance` (numeric) - Current cash balance
  - `initial_balance` (numeric) - Starting balance for P&L calculations
  - `total_realized_pnl` (numeric) - Total realized profit/loss
  - `created_at` (timestamptz)

  ### 3. securities
  Stock/security information with current prices
  - `ticker` (text, primary key) - Stock symbol
  - `company_name` (text) - Company name
  - `current_price` (numeric) - Latest price
  - `previous_close` (numeric) - Previous day closing price
  - `last_updated` (timestamptz)

  ### 4. holdings
  Current stock positions for each account
  - `id` (uuid, primary key)
  - `account_id` (uuid) - References accounts
  - `ticker` (text) - Stock symbol
  - `quantity` (numeric) - Number of shares
  - `average_cost` (numeric) - Average purchase price per share
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 5. transactions
  Complete trade history
  - `id` (uuid, primary key)
  - `account_id` (uuid) - References accounts
  - `ticker` (text) - Stock symbol
  - `transaction_type` (text) - BUY or SELL
  - `quantity` (numeric) - Number of shares
  - `price` (numeric) - Execution price
  - `fees` (numeric) - Transaction fees
  - `net_amount` (numeric) - Total amount including fees
  - `order_type` (text) - MARKET, LIMIT, or STOP
  - `status` (text) - PENDING, FILLED, or CANCELLED
  - `limit_price` (numeric) - Limit price for limit orders
  - `cost_basis` (numeric) - Cost basis for sold shares
  - `realized_pnl` (numeric) - Realized profit/loss for this trade
  - `executed_at` (timestamptz)
  - `created_at` (timestamptz)

  ## Security
  - Row Level Security enabled on all tables
  - Users can only access their own data
  - Securities table readable by all authenticated users

  ## Triggers
  - Auto-create profile on new user signup
  - Auto-create trading account with $100,000 balance for new users
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text,
  full_name text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create accounts table
CREATE TABLE IF NOT EXISTS accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  account_number text NOT NULL UNIQUE,
  account_type text NOT NULL DEFAULT 'PAPER' CHECK (account_type IN ('PAPER', 'LIVE')),
  balance numeric(15, 2) NOT NULL DEFAULT 100000.00,
  initial_balance numeric(15, 2) NOT NULL DEFAULT 100000.00,
  total_realized_pnl numeric(15, 2) NOT NULL DEFAULT 0.00,
  created_at timestamptz DEFAULT now()
);

-- Create securities table
CREATE TABLE IF NOT EXISTS securities (
  ticker text PRIMARY KEY,
  company_name text NOT NULL,
  current_price numeric(15, 4) NOT NULL,
  previous_close numeric(15, 4),
  last_updated timestamptz DEFAULT now()
);

-- Create holdings table
CREATE TABLE IF NOT EXISTS holdings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  ticker text NOT NULL REFERENCES securities(ticker),
  quantity numeric(15, 6) NOT NULL DEFAULT 0,
  average_cost numeric(15, 4) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(account_id, ticker)
);

-- Create transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  ticker text NOT NULL,
  transaction_type text NOT NULL CHECK (transaction_type IN ('BUY', 'SELL')),
  quantity numeric(15, 6) NOT NULL,
  price numeric(15, 4) NOT NULL,
  fees numeric(10, 2) NOT NULL DEFAULT 0,
  net_amount numeric(15, 2) NOT NULL,
  order_type text NOT NULL DEFAULT 'MARKET' CHECK (order_type IN ('MARKET', 'LIMIT', 'STOP')),
  status text NOT NULL DEFAULT 'FILLED' CHECK (status IN ('PENDING', 'FILLED', 'CANCELLED')),
  limit_price numeric(15, 4),
  cost_basis numeric(15, 4),
  realized_pnl numeric(15, 2) NOT NULL DEFAULT 0,
  executed_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_holdings_account_id ON holdings(account_id);
CREATE INDEX IF NOT EXISTS idx_holdings_ticker ON holdings(ticker);
CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_ticker ON transactions(ticker);
CREATE INDEX IF NOT EXISTS idx_transactions_executed_at ON transactions(executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE securities ENABLE ROW LEVEL SECURITY;
ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Accounts policies
CREATE POLICY "Users can view own accounts"
  ON accounts FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own accounts"
  ON accounts FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own accounts"
  ON accounts FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Securities policies (readable by all authenticated users)
CREATE POLICY "Authenticated users can view securities"
  ON securities FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage securities"
  ON securities FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Holdings policies
CREATE POLICY "Users can view own holdings"
  ON holdings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = holdings.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own holdings"
  ON holdings FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = holdings.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own holdings"
  ON holdings FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = holdings.account_id
      AND accounts.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = holdings.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own holdings"
  ON holdings FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = holdings.account_id
      AND accounts.user_id = auth.uid()
    )
  );

-- Transactions policies
CREATE POLICY "Users can view own transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = transactions.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own transactions"
  ON transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = transactions.account_id
      AND accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own transactions"
  ON transactions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = transactions.account_id
      AND accounts.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = transactions.account_id
      AND accounts.user_id = auth.uid()
    )
  );

-- Function to generate unique account number
CREATE OR REPLACE FUNCTION generate_account_number()
RETURNS text AS $$
BEGIN
  RETURN 'AT' || to_char(now(), 'YYYYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 8);
END;
$$ LANGUAGE plpgsql;

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
DECLARE
  new_account_id uuid;
BEGIN
  -- Create profile
  INSERT INTO profiles (id, username, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1))
  );

  -- Create trading account with $100,000 starting balance
  INSERT INTO accounts (user_id, account_number, account_type, balance, initial_balance)
  VALUES (NEW.id, generate_account_number(), 'PAPER', 100000.00, 100000.00)
  RETURNING id INTO new_account_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_holdings_updated_at
  BEFORE UPDATE ON holdings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
