import { createClient } from "@/lib/supabase/server";

// "Open" on an attached file: an address that works for a minute, signed as whoever is asking, so row level security
// decides (supabase/attachments.sql). Anyone else gets "not found".
export async function GET(_request: Request, context: RouteContext<"/attachments/[id]">) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data } = await supabase.from("attachments").select("storage_path").eq("id", id).maybeSingle();
  const signed = data?.storage_path ? (await supabase.storage.from("attachments").createSignedUrl(data.storage_path, 60)).data : null;
  if (!signed) return new Response("Not found", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: signed.signedUrl, "Cache-Control": "private, no-store" } });
}
