import { createBrowserClient } from "@supabase/ssr";

// The browser's client, with the member's own session. Only for listening to realtime changes and for sending a file to
// the upload address the server signed (attach.tsx): every read happens on the server, and every other write goes
// through app/actions.ts.
export const browserClient = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
