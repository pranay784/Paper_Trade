/*
  # Fix Signup Trigger to Bypass RLS

  ## Problem
  The `handle_new_user()` trigger function fails because RLS policies check `auth.uid()`
  during user signup, but the user isn't authenticated yet (auth.uid() returns NULL).

  ## Solution
  Grant the function permission to bypass RLS by:
  1. Ensuring the function owner has proper permissions
  2. Setting up the function to work correctly with RLS

  ## Changes
  - Grant necessary permissions to the postgres role
  - Recreate the trigger function with proper permissions
*/

-- Grant permission to insert into profiles and accounts
GRANT INSERT ON profiles TO postgres;
GRANT INSERT ON accounts TO postgres;

-- Drop and recreate the trigger function with proper setup
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
DECLARE
  new_account_id uuid;
BEGIN
  -- Create profile (bypasses RLS due to SECURITY DEFINER)
  INSERT INTO public.profiles (id, username, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1))
  );

  -- Create trading account with $100,000 starting balance
  INSERT INTO public.accounts (user_id, account_number, account_type, balance, initial_balance)
  VALUES (NEW.id, generate_account_number(), 'PAPER', 100000.00, 100000.00)
  RETURNING id INTO new_account_id;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't block user creation
    RAISE WARNING 'Error in handle_new_user: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION handle_new_user() TO postgres;
GRANT EXECUTE ON FUNCTION handle_new_user() TO authenticated;
GRANT EXECUTE ON FUNCTION handle_new_user() TO anon;
