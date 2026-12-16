import { beforeEach, expect, test, vi } from "vitest";

const supabase = vi.hoisted(() => {
  const state = { claims: { sub: "user-1" } as { sub: string } | null, existing: null as { id: string } | null, writeError: null as { message: string } | null };
  const insert = vi.fn(async () => ({ error: state.writeError }));
  const updateEq2 = vi.fn(async () => ({ error: state.writeError }));
  const updateEq1 = vi.fn(() => ({ eq: updateEq2 }));
  const update = vi.fn(() => ({ eq: updateEq1 }));
  const maybeSingle = vi.fn(async () => ({ data: state.existing, error: null }));
  const eq2 = vi.fn(() => ({ maybeSingle }));
  const eq1 = vi.fn(() => ({ eq: eq2 }));
  const select = vi.fn(() => ({ eq: eq1 }));
  const from = vi.fn(() => ({ select, insert, update }));
  const client = { auth: { getClaims: vi.fn(async () => ({ data: state.claims ? { claims: state.claims } : null })) }, from };
  return { state, insert, update, updateEq1, updateEq2, select, eq1, eq2, from, client };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => supabase.client }));

import { POST } from "@/app/api/saved/route";

const body = { url: "https://blog.example.com/post", title: "글 제목", author: "박서연", domain: "blog.example.com", wordCount: 1284, markdown: "# 본문" };
const post = (payload: unknown) => POST(new Request("http://localhost/api/saved", { method: "POST", body: typeof payload === "string" ? payload : JSON.stringify(payload) }));

beforeEach(() => {
  supabase.state.claims = { sub: "user-1" };
  supabase.state.existing = null;
  supabase.state.writeError = null;
  supabase.insert.mockClear();
  supabase.update.mockClear();
  supabase.updateEq1.mockClear();
  supabase.updateEq2.mockClear();
  supabase.from.mockClear();
});

test("로그인하지 않았으면 401이고 아무것도 저장하지 않는다 (인수 기준 5, 8)", async () => {
  supabase.state.claims = null;
  const res = await post(body);
  expect(res.status).toBe(401);
  expect(await res.json()).toEqual({ ok: false, code: "unauthorized" });
  expect(supabase.insert).not.toHaveBeenCalled();
  expect(supabase.update).not.toHaveBeenCalled();
});

test("새 글은 본인 user_id로 저장하고 created: true를 돌려준다 (인수 기준 1)", async () => {
  const res = await post(body);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, created: true });
  expect(supabase.from).toHaveBeenCalledWith("saved_articles");
  expect(supabase.insert).toHaveBeenCalledWith({ user_id: "user-1", url: body.url, title: body.title, author: body.author, domain: body.domain, word_count: 1284, markdown: body.markdown });
  expect(supabase.update).not.toHaveBeenCalled();
});

test("이미 저장한 URL이면 같은 항목을 덮어쓰고 created: false를 돌려준다 (인수 기준 3)", async () => {
  supabase.state.existing = { id: "row-1" };
  const res = await post({ ...body, title: "바뀐 제목" });
  expect(await res.json()).toEqual({ ok: true, created: false });
  // 갱신은 url·user_id를 건드리지 않는다. 그 두 열은 update 권한이 없어 upsert가 거절당한다.
  expect(supabase.update).toHaveBeenCalledWith({ title: "바뀐 제목", author: body.author, domain: body.domain, word_count: 1284, markdown: body.markdown });
  expect(supabase.updateEq1).toHaveBeenCalledWith("id", "row-1");
  expect(supabase.updateEq2).toHaveBeenCalledWith("user_id", "user-1");
  expect(supabase.insert).not.toHaveBeenCalled();
});

test("클라이언트가 user_id를 보내도 로그인한 사용자 ID로 저장한다 (인수 기준 4)", async () => {
  await post({ ...body, user_id: "someone-else", id: "x", saved_at: "2000-01-01" });
  const [row] = supabase.insert.mock.calls[0] as unknown as [Record<string, unknown>];
  expect(row.user_id).toBe("user-1");
  expect(row).not.toHaveProperty("id");
  expect(row).not.toHaveProperty("saved_at");
});

test("JSON이 아니거나 필드가 잘못되면 400이다", async () => {
  expect((await post("{not json")).status).toBe(400);
  const res = await post({ ...body, url: "ftp://example.com" });
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ ok: false, code: "invalid" });
  expect(supabase.insert).not.toHaveBeenCalled();
  expect(supabase.update).not.toHaveBeenCalled();
});

test("본문이 너무 크면 413이다 (인수 기준 9)", async () => {
  const res = await post({ ...body, markdown: "가".repeat(2_000_000) });
  expect(res.status).toBe(413);
  expect(await res.json()).toEqual({ ok: false, code: "too-large" });
});

test("저장소 오류는 새 글이든 기존 글이든 500이다 (인수 기준: 저장 실패 안내)", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  supabase.state.writeError = { message: "boom" };
  for (const existing of [null, { id: "row-1" }]) {
    supabase.state.existing = existing;
    const res = await post(body);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, code: "save-failed" });
  }
});
