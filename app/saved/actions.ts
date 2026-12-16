"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function deleteSavedArticle(id: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { ok: false };

  const { error } = await supabase.from("saved_articles").delete().eq("id", id).eq("user_id", userId);
  if (error) return { ok: false };

  revalidatePath("/saved");
  return { ok: true };
}
