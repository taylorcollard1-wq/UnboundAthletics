import { createClient } from "@supabase/supabase-js";

// Supabase publishable keys are designed for browser use. Row-level security
// protects the data; never put a service_role or secret key in this file.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://aenakosqvfpkuqsuetab.supabase.co";
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_B09vhcbUuLsERYo0OnUo4Q_Z1iBzKbY";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    experimental: { passkey: true }
  }
});
