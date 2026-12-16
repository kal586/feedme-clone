import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: async () => ({ data: null }) } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import Home from "@/app/page";

test("첫 화면은 한국어 제목, URL 입력란, 빈 상태를 보여준다 (인수 기준 15)", async () => {
  render(await Home());
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("웹 페이지를 Markdown으로 바꿔 LLM에 바로 넘기세요");
  expect(screen.getByLabelText("웹 페이지 URL")).toBeInTheDocument();
  expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
});
