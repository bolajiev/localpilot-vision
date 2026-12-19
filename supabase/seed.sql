-- Local development seed notes.
-- AURA intentionally does not ship demo accounts, tokens or private images.
-- Create users through Supabase Auth (Dashboard → Authentication → Users or
-- `supabase auth admin create-user`) and sign in through the app.
--
-- After creating a user, their profile row is created by the
-- `on_auth_user_created` trigger. Devices register themselves on first launch.
select 'AURA seed: create users via Supabase Auth; no demo secrets are seeded.' as note;
