import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
// Supabase renamed the "anon" key to the "publishable" key; both are the same public client key.
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT'));

export class WaitlistError extends Error {
  constructor(
    public code: 'invalid' | 'network' | 'not_configured',
    message: string,
  ) {
    super(message);
  }
}

let client: Promise<SupabaseClient> | null = null;

// supabase-js is loaded on first submit, so it never weighs on the initial page load.
function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }),
  );
  return client;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Adds an email to the waitlist through the `join_waitlist` Postgres function
 * (see supabase/schema.sql). The table itself is not reachable from the browser.
 */
export async function joinWaitlist(email: string, source: string): Promise<void> {
  if (!isConfigured) {
    if (import.meta.env.DEV) {
      console.warn('[waitlist] Supabase env vars are not set. Simulating a successful signup in dev; nothing was stored.');
      await sleep(900);
      return;
    }
    throw new WaitlistError('not_configured', 'The waitlist is not connected yet. Please try again soon.');
  }

  let error: { message: string } | null;
  try {
    const supabase = await getClient();
    ({ error } = await supabase.rpc('join_waitlist', { p_email: email, p_source: source }));
  } catch {
    throw new WaitlistError('network', 'Could not reach the server. Check your connection and try again.');
  }

  if (error) {
    if (error.message.includes('invalid_email')) throw new WaitlistError('invalid', 'That email address does not look right.');
    throw new WaitlistError('network', 'Something went wrong on our side. Please try again in a moment.');
  }
}
