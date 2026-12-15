/**
 * Your Supabase project (Dashboard > Project Settings > API). Both values are meant to be public:
 * the database's security rules (supabase/schema.sql) decide what anyone can see or change.
 * Leave them empty to play without accounts (progress stays on this device only).
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
export const ONLINE = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
