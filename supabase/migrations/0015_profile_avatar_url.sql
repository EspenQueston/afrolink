-- Add profile picture support (avatar_url) to user profiles.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;
