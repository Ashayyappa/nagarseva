// Public settings for the front end. These two Supabase values are safe to publish:
// the anon key only allows what the row-level security rules in supabase/schema.sql permit.
// Leave them empty to run the app in demo mode with sample data.
window.NAGARSEVA_CONFIG = {
  SUPABASE_URL: '',        // e.g. 'https://abcdefghijkl.supabase.co'
  SUPABASE_ANON_KEY: '',   // Supabase → Project Settings → API → anon public key
  AI_ENDPOINT: '/api/analyze',
  CITY: { name: 'Pune', center: [18.5204, 73.8567], zoom: 12 }
};
