-- Data fix for the hosted project (not a migration).
-- supabase/seed.sql inserted the guide markdown with '...\n...' plain literals, so the
-- database stores a backslash followed by "n" instead of line breaks and the guides render
-- as one broken line. seed.sql now uses E'...' strings; this repairs rows already loaded.
-- Safe to run more than once.

UPDATE public.guide_translations
SET body_mdx = replace(body_mdx, '\n', E'\n')
WHERE strpos(body_mdx, '\n') > 0;
