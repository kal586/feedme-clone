import { createClient } from "@/lib/supabase/server";
import { parseSaveInput } from "@/lib/saved/validate";

type SaveResponse =
  | { ok: true; created: boolean }
  | { ok: false; code: "unauthorized" | "invalid" | "too-large" | "save-failed" };

const reply = (body: SaveResponse, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return reply({ ok: false, code: "unauthorized" }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply({ ok: false, code: "invalid" }, 400);
  }
  const parsed = parseSaveInput(body);
  if (!parsed.ok) return reply({ ok: false, code: parsed.code }, parsed.code === "too-large" ? 413 : 400);

  const { url, title, author, domain, wordCount, markdown } = parsed.value;
  const { data: existing } = await supabase
    .from("saved_articles")
    .select("id")
    .eq("user_id", userId)
    .eq("url", url)
    .maybeSingle();

  // user_id는 항상 로그인한 사용자 값이다. 요청 본문의 다른 필드는 쓰지 않는다.
  // upsert를 쓰지 않는 이유: upsert는 url·user_id까지 SET하는데, 그 두 열에는 update 권한을 주지 않았다.
  const { error } = existing
    ? await supabase
        .from("saved_articles")
        .update({ title, author, domain, word_count: wordCount, markdown })
        .eq("id", existing.id)
        .eq("user_id", userId)
    : await supabase
        .from("saved_articles")
        .insert({ user_id: userId, url, title, author, domain, word_count: wordCount, markdown });
  if (error) {
    console.error("saved_articles write failed", error);
    return reply({ ok: false, code: "save-failed" }, 500);
  }

  return reply({ ok: true, created: !existing });
}
