import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const db = vi.hoisted(() => {
  const state = { claims: { sub: "user-1" } as { sub: string } | null, row: null as unknown, error: null as { code: string; message?: string } | null };
  const maybeSingle = vi.fn(async () => ({ data: state.row, error: state.error }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const client = { auth: { getClaims: vi.fn(async () => ({ data: state.claims ? { claims: state.claims } : null })) }, from };
  return { state, eq, from, client };
});
const nav = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }),
  notFound: vi.fn(() => { throw new Error("NOT_FOUND"); }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db.client }));
vi.mock("next/navigation", () => ({ ...nav, useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import SavedArticlePage from "@/app/saved/[id]/page";

const props = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const ROW = { id: "r1", url: "https://a.example.com/p", title: "저장한 제목", author: "이서진", domain: "a.example.com", word_count: 2310, markdown: "# 소제목\n\n저장해 둔 본문입니다.", saved_at: "2026-12-15T03:00:00Z" };

beforeEach(() => {
  db.state.claims = { sub: "user-1" };
  db.state.row = ROW;
  db.state.error = null;
  nav.redirect.mockClear(); nav.notFound.mockClear();
});

test("로그인하지 않았으면 로그인 후 이 글로 돌아오도록 보낸다 (인수 기준 5)", async () => {
  db.state.claims = null;
  await expect(SavedArticlePage(props("r1"))).rejects.toThrow("REDIRECT:/auth/login?next=/saved/r1");
});

test("저장해 둔 제목, 저자, 도메인 링크, 저장 날짜, 본문과 내보내기 툴바를 보인다 (인수 기준 2, 7)", async () => {
  render(await SavedArticlePage(props("r1")));
  expect(screen.getByRole("heading", { level: 2, name: "저장한 제목" })).toBeInTheDocument();
  expect(screen.getByText("이서진")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "a.example.com" })).toHaveAttribute("href", "https://a.example.com/p");
  expect(screen.getByText(/12월 15일에 저장한 내용/)).toBeInTheDocument();
  expect(screen.getByText("저장해 둔 본문입니다.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "복사하기" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: ".md 다운로드" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /저장한 글/ })).toHaveAttribute("href", "/saved");
  expect(screen.getByRole("button", { name: "삭제: 저장한 제목" })).toBeInTheDocument();
});

test("내 글이 아니거나 없는 글(RLS로 0행)이면 없는 글로 처리한다 (인수 기준 4)", async () => {
  db.state.row = null;
  await expect(SavedArticlePage(props("someone-elses"))).rejects.toThrow("NOT_FOUND");
});

test("id 형식이 uuid가 아니어서 DB가 오류를 내도 없는 글로 처리한다", async () => {
  db.state.row = null;
  db.state.error = { code: "22P02" };
  await expect(SavedArticlePage(props("not-a-uuid"))).rejects.toThrow("NOT_FOUND");
});

test("그 밖의 DB 오류는 없는 글이 아니라 오류로 처리한다", async () => {
  db.state.row = null;
  db.state.error = { code: "XX000", message: "boom" };
  await expect(SavedArticlePage(props("r1"))).rejects.toThrow("boom");
});
