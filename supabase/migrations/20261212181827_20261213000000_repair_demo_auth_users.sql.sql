/*
# Repair demo login accounts (auth identity fields)

1. Purpose
   - The seed migration inserted demo users directly into `auth.users` with only
     email, password, and confirmation fields. Supabase Auth additionally requires
     `aud`, `role`, `instance_id`, and empty-string token bookkeeping columns
     (`confirmation_token`, `recovery_token`, `email_change*`) for a password
     sign-in to succeed. Missing values caused "Invalid login credentials" even
     with the correct password.

2. Modified tables
   - `auth.users`: fills the missing identity fields for the four demo accounts
     (admin@demo.io, manager@demo.io, employee@demo.io, employee2@demo.io):
     - `instance_id` = '00000000-0000-0000-000-000000000000'
     - `aud` = 'authenticated', `role` = 'authenticated'
     - `confirmation_token` / `recovery_token` / `email_change_token_new` / `email_change` = ''
     - `email_confirmed_at` = now() (drives the generated `confirmed_at` column)
   - No other rows are touched; real users created through the app's Register
     page already get correct values from Supabase Auth.

3. Security
   - No RLS, policy, or grant changes. `auth.users` is only writable here because
     migrations run with elevated privileges; the app cannot modify it.

4. Important notes
   - This migration is idempotent: re-running only rewrites the same values.
   - `confirmed_at` is a GENERATED column and is intentionally NOT set directly.
   - Do not remove this migration: a database rebuild replays the seed migration
     (which still inserts users the incomplete way) and then this repair.
*/

UPDATE auth.users SET
  instance_id = '00000000-0000-0000-0000-000000000000',
  aud = 'authenticated',
  role = 'authenticated',
  is_super_admin = false,
  confirmation_token = '',
  recovery_token = '',
  email_change_token_new = '',
  email_change = '',
  email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE email IN ('admin@demo.io', 'manager@demo.io', 'employee@demo.io', 'employee2@demo.io');
