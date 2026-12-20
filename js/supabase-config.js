/* Supabase connection settings.
   Both values are PUBLIC by design (security comes from the Row Level Security rules in supabase/schema.sql).
   Find them in Supabase > Project Settings > API. NEVER paste the "service_role" key here. */
const SUPABASE_URL = 'YOUR_PROJECT_URL';       // e.g. https://abcdxyz.supabase.co
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';     // the long "anon" / "public" key
