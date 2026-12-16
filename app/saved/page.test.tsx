import { render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const db = vi.hoisted(() => {
  const state = { claims: { sub: "user-1" } as { sub: string } | null, rows: [] as unknown[], error: null as { message: string } | null };
  const limit = vi.fn(async () => ({ data: state.error ? null : state.rows, error: state.error }));
  const order = vi.fn(() => ({ limit }));
  const select = vi.fn(() => ({ order }));
  const from = vi.fn(() => ({ select }));
  const client = { auth: { getClaims: vi.fn(async () => ({ data: state.claims ? { claims: state.claims } : null })) }, from };
  return { state, select, order, limit, from, client };
});
const redirect = vi.hoisted(() => vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db.client }));
vi.mock("next/navigation", () => ({ redirect, useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import SavedPage from "@/app/saved/page";

const row = (over: Record<string, unknown>) => ({ id: "r1", title: "제목", author: null, domain: "a.example.com", saved_at: "2026-12-15T03:00:00Z", ...over });

beforeEach(() => {
  db.state.claims = { sub: "user-1" };
  db.state.rows = [];
  db.state.error = null;
  redirect.mockClear();
});

test("로그인하지 않았으면 로그인 후 이 화면으로 돌아오도록 보낸다 (인수 기준 5)", async () => {
  db.state.claims = null;
  await expect(SavedPage()).rejects.toThrow("REDIRECT:/auth/login?next=/saved");
});

test("저장 시각이 최근인 순으로 가져온다 (인수 기준 1)", async () => {
  await SavedPage();
  expect(db.from).toHaveBeenCalledWith("saved_articles");
  expect(db.order).toHaveBeenCalledWith("saved_at", { ascending: false });
});

test("각 항목에 제목, 저자, 도메인, 저장 날짜를 보이고 보기 화면으로 연결한다", async () => {
  db.state.rows = [
    row({ id: "r1", title: "첫 글", author: "이서진", domain: "a.example.com" }),
    row({ id: "r2", title: "둘째 글", author: null, domain: "ko.wikipedia.org", saved_at: "2025-11-03T03:00:00Z" }),
  ];
  render(await SavedPage());
  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(within(items[0]).getByRole("link", { name: /첫 글/ })).toHaveAttribute("href", "/saved/r1");
  expect(items[0]).toHaveTextContent("이서진");
  expect(items[0]).toHaveTextContent("a.example.com");
  expect(items[0]).toHaveTextContent("12월 15일 저장");
  expect(items[1]).not.toHaveTextContent("이서진");
  expect(items[1]).toHaveTextContent("2025년 11월 3일 저장");
  expect(screen.getByRole("button", { name: "삭제: 첫 글" })).toBeInTheDocument();
});

test("저장한 글이 없으면 빈 상태와 변환 화면 링크를 보인다", async () => {
  render(await SavedPage());
  expect(screen.getByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "변환하러 가기" })).toHaveAttribute("href", "/");
  expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
});

test("목록 조회가 실패하면 빈 상태로 보이지 않고 오류로 처리한다", async () => {
  db.state.error = { message: "boom" };
  await expect(SavedPage()).rejects.toThrow();
});
