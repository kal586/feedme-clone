import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ConvertResponse } from "@/lib/convert/types";

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

import { Converter } from "@/components/converter/converter";

const RESULT = { url: "https://blog.example.com/post", title: "글 제목", author: "박서연", domain: "blog.example.com", wordCount: 1284, markdown: "# 본문\n\n내용" };
const converted: ConvertResponse = { ok: true, result: RESULT };

let fetchMock: ReturnType<typeof vi.fn>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

async function convert() {
  fetchMock.mockResolvedValueOnce(json(converted));
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: RESULT.url } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  await screen.findByTestId("result-meta");
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  toast.mockClear(); toast.success.mockClear(); toast.error.mockClear(); push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

test("로그인했으면 결과 옆에 저장 버튼이 보인다", async () => {
  render(<Converter signedIn />);
  expect(screen.queryByRole("button", { name: /저장/ })).not.toBeInTheDocument();
  await convert();
  expect(screen.getByRole("button", { name: "저장" })).toBeInTheDocument();
});

test("저장하면 변환 결과 그대로 서버에 보내고 저장됨으로 바뀐다 (인수 기준 1)", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockResolvedValueOnce(json({ ok: true, created: true }));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  expect(await screen.findByRole("button", { name: "저장됨" })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith("/api/saved", expect.objectContaining({ method: "POST" }));
  const sent = JSON.parse((fetchMock.mock.calls.at(-1)![1] as RequestInit).body as string);
  expect(sent).toEqual(RESULT);
  expect(toast.success).toHaveBeenCalledWith("저장했습니다", expect.objectContaining({ action: expect.objectContaining({ label: "저장한 글 보기" }) }));
});

test("토스트의 '저장한 글 보기'는 목록으로 이동한다", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockResolvedValueOnce(json({ ok: true, created: true }));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await screen.findByRole("button", { name: "저장됨" });
  toast.success.mock.calls[0][1].action.onClick();
  expect(push).toHaveBeenCalledWith("/saved");
});

test("이미 저장한 글이면 갱신했다고 알린다 (인수 기준 3)", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockResolvedValueOnce(json({ ok: true, created: false }));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await screen.findByRole("button", { name: "저장됨" });
  expect(toast.success).toHaveBeenCalledWith("최신 내용으로 갱신했습니다", expect.anything());
});

test("저장 중에는 버튼이 잠긴다", async () => {
  render(<Converter signedIn />);
  await convert();
  let finish!: (r: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (finish = r)));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  expect(await screen.findByRole("button", { name: "저장 중" })).toBeDisabled();
  finish(json({ ok: true, created: true }));
  await screen.findByRole("button", { name: "저장됨" });
});

test("저장에 실패하면 오류 알림을 보이고 변환 결과와 저장 버튼은 그대로다", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockResolvedValueOnce(json({ ok: false, code: "save-failed" }, 500));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  expect(await screen.findByText("저장하지 못했습니다")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "글 제목" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "저장됨" })).not.toBeInTheDocument();
});

test("네트워크 오류도 같은 오류 알림으로 보여 주고, 다시 저장하면 알림이 사라진다", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await screen.findByText("저장하지 못했습니다");
  fetchMock.mockResolvedValueOnce(json({ ok: true, created: true }));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await screen.findByRole("button", { name: "저장됨" });
  expect(screen.queryByText("저장하지 못했습니다")).not.toBeInTheDocument();
});

test("본문이 너무 크면 크기 때문에 못 저장했다고 알린다 (인수 기준 9)", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockResolvedValueOnce(json({ ok: false, code: "too-large" }, 413));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  expect(await screen.findByText(/5MB/)).toBeInTheDocument();
});

test("새 변환을 하면 저장됨 표시와 오류 알림이 사라진다", async () => {
  render(<Converter signedIn />);
  await convert();
  fetchMock.mockResolvedValueOnce(json({ ok: true, created: true }));
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await screen.findByRole("button", { name: "저장됨" });
  await convert();
  expect(screen.getByRole("button", { name: "저장" })).toBeInTheDocument();
});

test("로그인하지 않았으면 저장 대신 로그인 안내를 보이고 변환 결과는 유지한다 (인수 기준 5)", async () => {
  render(<Converter signedIn={false} />);
  await convert();
  expect(screen.queryByRole("button", { name: /^저장/ })).not.toBeInTheDocument();
  expect(screen.getByText(/로그인하면 이 글을 저장해 두고/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/auth/login?next=%2F");
  expect(screen.getByRole("heading", { level: 2, name: "글 제목" })).toBeInTheDocument();
});
