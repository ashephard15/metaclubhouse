import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ONLINE, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

let client: SupabaseClient | null = null;
/** The shared Supabase client (null when accounts aren't set up). */
export function sb(): SupabaseClient | null {
  if (!ONLINE) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, storageKey: 'te-teacher-auth' } });
  return client;
}
