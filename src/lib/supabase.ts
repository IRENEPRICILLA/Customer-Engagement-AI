import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  // Fail loudly instead of a broken login screen with no explanation
  console.error(
    'Database connection is not configured. The VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY environment variables are missing. ' +
    'Reconnect the database (database icon > Advanced) so Bolt re-injects them, then reload.'
  );
}

export const supabase = createClient(supabaseUrl ?? 'https://placeholder.supabase.co', supabaseAnonKey ?? 'missing-anon-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export type Role = 'admin' | 'manager' | 'employee';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  org_id: string | null;
  created_at: string;
}

export interface Organization {
  id: string;
  name: string;
  settings: Record<string, unknown>;
  created_at: string;
}
