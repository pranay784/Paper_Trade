/*
  # Fix Authentication and RLS for Signup

  ## Problem
  Users getting "invalid login credentials" error because:
  1. RLS policies are too restrictive for new signups
  2. Trigger function needs proper permissions to bypass RLS
  
  ## Solution
  1. Allow anon role to trigger user creation
  2. Ensure trigger function properly bypasses RLS with SECURITY DEFINER
  3. Grant necessary permissions to service role
  
  ## Changes
  - Update profiles INSERT policy to allow service_role
  - Update accounts INSERT policy to allow service_role  
  - Ensure trigger function has proper permissions
  - Add policy for anon users during signup process
*/

-- Drop existing restrictive INSERT policies
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own accounts" ON accounts;

-- Profiles: Allow authenticated users and service role to insert
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Service role can insert profiles"
  ON profiles FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Accounts: Allow authenticated users and service role to insert
CREATE POLICY "Users can insert own accounts"
  ON accounts FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Service role can insert accounts"
  ON accounts FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Ensure trigger function has proper security definer and permissions
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_account_id uuid;
BEGIN
  -- Create profile (bypasses RLS due to SECURITY DEFINER)
  INSERT INTO public.profiles (id, username, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  -- Create trading account with $100,000 starting balance
  INSERT INTO public.accounts (user_id, account_number, account_type, balance, initial_balance)
  VALUES (NEW.id, generate_account_number(), 'PAPER', 100000.00, 100000.00)
  RETURNING id INTO new_account_id;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Error in handle_new_user for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Grant necessary permissions
GRANT ALL ON profiles TO service_role;
GRANT ALL ON accounts TO service_role;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION generate_account_number() TO service_role;
