/* Supabase connection settings.
   Both values are PUBLIC by design: the publishable key is meant to be used in browsers, and your data is
   protected by the Row Level Security rules in supabase/schema.sql.
   Find them in the Supabase dashboard: Connect dialog, or Settings > API Keys.
   NEVER paste a secret key (sb_secret_...) or the legacy service_role key here. */
const SUPABASE_URL = 'https://auybmusrcusiaubfmkqe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_dofGqrJx4GO_ZgGxQ2gslA_EFL9Igot';   // the "publishable" key (replaces the old anon key)
