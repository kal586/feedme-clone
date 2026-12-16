import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/auth/login?next=/settings");

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userId)
    .single();

  return (
    <main className="mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 pt-6 pb-12">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-semibold tracking-tight">설정</h1>
        <p className="text-[15px] text-muted-foreground">계정 정보를 확인하고 표시 이름을 바꿉니다.</p>
      </div>
      <div className="max-w-sm">
        <SettingsForm email={profile?.email ?? ""} displayName={profile?.display_name ?? ""} />
      </div>
    </main>
  );
}
