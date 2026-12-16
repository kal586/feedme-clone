import { beforeEach, expect, test, vi } from "vitest";

const db = vi.hoisted(() => {
  const state = { claims: { sub: "user-1" } as { sub: string } | null, error: null as { message: string } | null };
  const eq2 = vi.fn(async () => ({ error: state.error }));
  const eq1 = vi.fn(() => ({ eq: eq2 }));
  const del = vi.fn(() => ({ eq: eq1 }));
  const from = vi.fn(() => ({ delete: del }));
  const client = { auth: { getClaims: vi.fn(async () => ({ data: state.claims ? { claims: state.claims } : null })) }, from };
  return { state, eq1, eq2, del, from, client };
});
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db.client }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { deleteSavedArticle } from "@/app/saved/actions";

beforeEach(() => {
  db.state.claims = { sub: "user-1" };
  db.state.error = null;
  db.from.mockClear(); db.del.mockClear(); db.eq1.mockClear(); db.eq2.mockClear(); revalidatePath.mockClear();
});

test("본인의 저장한 글을 id와 user_id로 지우고 목록을 새로 고친다 (인수 기준 6)", async () => {
  expect(await deleteSavedArticle("row-1")).toEqual({ ok: true });
  expect(db.from).toHaveBeenCalledWith("saved_articles");
  expect(db.eq1).toHaveBeenCalledWith("id", "row-1");
  expect(db.eq2).toHaveBeenCalledWith("user_id", "user-1");
  expect(revalidatePath).toHaveBeenCalledWith("/saved");
});

test("로그인하지 않았으면 지우지 않는다", async () => {
  db.state.claims = null;
  expect(await deleteSavedArticle("row-1")).toEqual({ ok: false });
  expect(db.del).not.toHaveBeenCalled();
});

test("저장소 오류면 ok: false를 돌려주고 목록을 새로 고치지 않는다", async () => {
  db.state.error = { message: "boom" };
  expect(await deleteSavedArticle("row-1")).toEqual({ ok: false });
  expect(revalidatePath).not.toHaveBeenCalled();
});
