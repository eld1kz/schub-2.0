import { createBrowserClient } from "@supabase/ssr";

// The browser's client, with the member's own session. Only for listening to realtime changes: every read happens on
// the server, and every write goes through app/actions.ts.
export const browserClient = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
