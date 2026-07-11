-- The pending-approval screen unlocks live via a subscription on the user's own
-- profile row — profiles must therefore be in the realtime publication.
alter publication supabase_realtime add table public.profiles;
