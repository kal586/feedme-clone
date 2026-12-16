"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type SettingsState = { status: "idle" | "saved" | "error"; message?: string };

export async function updateDisplayName(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { status: "error", message: "로그인이 필요합니다." };

  const raw = formData.get("display_name");
  const displayName = typeof raw === "string" ? raw.trim() : "";

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName === "" ? null : displayName })
    .eq("id", userId);
  if (error) return { status: "error", message: error.message };

  revalidatePath("/settings");
  return { status: "saved", message: "저장했습니다." };
}
