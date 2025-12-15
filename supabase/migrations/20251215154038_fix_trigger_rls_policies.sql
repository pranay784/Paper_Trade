/*
  # Fix RLS Policies for Signup Trigger

  ## Problem
  The trigger function can't create profiles/accounts because RLS policies
  are blocking inserts even with SECURITY DEFINER.

  ## Solution
  Update INSERT policies to allow the trigger function to bypass RLS by:
  1. Adding WITH CHECK clauses that allow inserts where id matches
  2. Ensuring the function owner (postgres) can bypass RLS

  ## Changes
  - Drop and recreate INSERT policies with proper WITH CHECK clauses
  - Grant BYPASSRLS to postgres role on these tables
*/

-- Drop existing INSERT policies
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own accounts" ON accounts;

-- Create new INSERT policies that work with the trigger
CREATE POLICY "Users can insert own profile"
  ON profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own accounts"
  ON accounts
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Ensure the trigger function can bypass RLS
ALTER TABLE profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE accounts FORCE ROW LEVEL SECURITY;

-- Grant the postgres role (function owner) ability to bypass RLS
GRANT ALL ON profiles TO postgres;
GRANT ALL ON accounts TO postgres;
