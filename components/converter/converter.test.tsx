import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ConvertResponse } from "@/lib/convert/types";

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { Converter } from "@/components/converter/converter";

const BODY = "첫 문단입니다.[^1]\n\n| 항목 | 값 |\n| --- | --- |\n| 가 | 1 |\n\n[링크](https://example.com/x)\n\n[^1]: 각주 내용";
const ok = (over: Partial<Extract<ConvertResponse, { ok: true }>["result"]> = {}): ConvertResponse => ({
  ok: true,
  result: { url: "https://blog.example.com/post", title: "글 제목", author: "박서연", domain: "blog.example.com", wordCount: 1284, markdown: BODY, ...over },
});
const fail = (code: "fetch-failed" | "blocked-address", title: string): ConvertResponse => ({
  ok: false,
  error: { code, title, message: "다시 시도하세요." },
});

let fetchMock: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
let open: ReturnType<typeof vi.fn>;

function respond(body: ConvertResponse, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

async function convert(url = "https://blog.example.com/post") {
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: url } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  await screen.findByTestId("result-meta");
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  open = vi.fn();
  vi.stubGlobal("open", open);
  toast.mockClear(); toast.success.mockClear(); toast.error.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

test("처음에는 빈 상태 안내가 보이고 내보내기 툴바는 없다", () => {
  render(<Converter />);
  expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "복사하기" })).not.toBeInTheDocument();
});

test("변환하면 제목, 메타 줄, 렌더링된 표·각주·링크가 보인다 (인수 기준 1, 2, 16)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  expect(fetchMock).toHaveBeenCalledWith("/api/convert", expect.objectContaining({ method: "POST", body: JSON.stringify({ url: "https://blog.example.com/post" }) }));
  expect(screen.getByRole("heading", { level: 2, name: "글 제목" })).toBeInTheDocument();
  const meta = screen.getByTestId("result-meta");
  expect(meta).toHaveTextContent("박서연");
  expect(meta).toHaveTextContent("단어 1,284개");
  expect(within(meta).getByRole("link", { name: "blog.example.com" })).toHaveAttribute("href", "https://blog.example.com/post");
  expect(screen.getByRole("table")).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: "항목" })).toBeInTheDocument();
  expect(screen.getByText("각주 내용")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "링크" })).toHaveAttribute("href", "https://example.com/x");
});

test("저자가 없으면 저자 없이 도메인과 단어 수만 나온다 (인수 기준 16)", async () => {
  respond(ok({ author: null }));
  render(<Converter />);
  await convert();
  const meta = screen.getByTestId("result-meta");
  expect(meta.textContent).not.toContain("박서연");
  expect(meta.textContent).not.toMatch(/^\s*·/);
  expect(meta).toHaveTextContent("blog.example.com");
});

test("변환 중에는 로딩 상태가 보이고 입력란과 변환 버튼이 잠긴다 (인수 기준 3)", async () => {
  let release!: (r: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (release = r)));
  render(<Converter />);
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: "https://a.example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  expect(await screen.findByText(/본문을 추출하는 중/)).toBeInTheDocument();
  expect(screen.getByLabelText("웹 페이지 URL")).toBeDisabled();
  expect(screen.getByRole("button", { name: "변환 중" })).toBeDisabled();
  fireEvent.submit(screen.getByLabelText("웹 페이지 URL").closest("form")!);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  release(new Response(JSON.stringify(ok())));
  await screen.findByTestId("result-meta");
});

test("http·https가 아닌 입력은 요청 없이 형식 오류를 보인다 (인수 기준 11)", () => {
  render(<Converter />);
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: "ftp://x.com" } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  expect(screen.getByText("http:// 또는 https://로 시작하는 웹 페이지 주소를 입력하세요.")).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

test("서버 오류는 메시지를 보이고 이전 결과를 그대로 둔다 (인수 기준 11)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  respond(fail("blocked-address", "변환할 수 없는 주소입니다"), 400);
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: "http://localhost" } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  expect(await screen.findByText("변환할 수 없는 주소입니다")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "글 제목" })).toBeInTheDocument();
});

test("네트워크 오류도 가져오기 실패 문구로 보인다", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
  render(<Converter />);
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: "https://a.example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  expect(await screen.findByText("페이지를 가져오지 못했습니다")).toBeInTheDocument();
});

test("지우기는 입력, 결과, 오류, 프롬프트 선택, 직접 입력 문장을 모두 초기화한다 (인수 기준 4)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
  fireEvent.change(screen.getByLabelText("직접 입력 프롬프트"), { target: { value: "내 문장" } });
  respond(fail("fetch-failed", "페이지를 가져오지 못했습니다"), 502);
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  await screen.findByText("페이지를 가져오지 못했습니다");

  fireEvent.click(screen.getByRole("button", { name: "입력 지우기" }));
  expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue("");
  expect(screen.queryByTestId("result-meta")).not.toBeInTheDocument();
  expect(screen.queryByText("페이지를 가져오지 못했습니다")).not.toBeInTheDocument();
  expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();

  respond(ok());
  await convert();
  expect(screen.getByRole("button", { name: "직접 입력" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByLabelText("직접 입력 프롬프트")).not.toBeInTheDocument();
});

test("복사하기는 렌더링이 아닌 Markdown 원문을 복사하고 프롬프트를 붙이지 않는다 (인수 기준 5, 9)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
  fireEvent.click(screen.getByRole("button", { name: "복사하기" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(BODY));
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
});

test("클립보드가 막히면 실패를 알린다", async () => {
  respond(ok());
  writeText.mockRejectedValueOnce(new Error("denied"));
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "복사하기" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
});

test(".md 다운로드는 제목으로 만든 파일 이름의 UTF-8 파일을 저장한다 (인수 기준 6, 9)", async () => {
  respond(ok({ title: "a/b: 제목?" }));
  const createObjectURL = vi.fn().mockReturnValue("blob:x");
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
  const clicked: string[] = [];
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.download); });
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
  fireEvent.click(screen.getByRole("button", { name: ".md 다운로드" }));
  expect(clicked).toEqual(["ab 제목.md"]);
  const blob = createObjectURL.mock.calls[0][0] as Blob;
  expect(blob.type).toBe("text/markdown;charset=utf-8");
  expect(await blob.text()).toBe(BODY);
  click.mockRestore();
});

test("프리셋을 고르고 ChatGPT로 열면 '프롬프트 + 빈 줄 + 본문'이 채워진 새 탭이 열린다 (인수 기준 7)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
  fireEvent.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));
  expect(open).toHaveBeenCalledTimes(1);
  expect(open.mock.calls[0][0]).toBe(`https://chatgpt.com/?q=${encodeURIComponent(`요약해줘\n\n${BODY}`)}`);
  expect(open.mock.calls[0][1]).toBe("_blank");
  expect(writeText).not.toHaveBeenCalled();
});

test("Claude로 열기도 같은 방식이고, 프롬프트가 없으면 본문만 보낸다 (인수 기준 7, 9)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));
  expect(open.mock.calls[0][0]).toBe(`https://claude.ai/new?q=${encodeURIComponent(BODY)}`);
});

test("프리셋 선택은 배타적이고 다시 누르면 해제된다 (프롬프트 규칙)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  const a = screen.getByRole("button", { name: "요약해줘" });
  const b = screen.getByRole("button", { name: "쉽게 설명해줘" });
  fireEvent.click(a);
  expect(a).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(b);
  expect(a).toHaveAttribute("aria-pressed", "false");
  expect(b).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(b);
  expect(b).toHaveAttribute("aria-pressed", "false");
});

test("직접 입력은 입력란이 나타나고, 다른 선택으로 바꾸면 사라진다. 미리보기가 따라 바뀐다 (인수 기준 10, 17)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  const preview = screen.getByTestId("prompt-preview");
  expect(preview).toHaveTextContent("프롬프트 없이 본문만 보냅니다.");
  fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
  expect(preview).toHaveTextContent("본문 앞에 “요약해줘”를 붙여 보냅니다.");
  fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
  expect(preview).toHaveTextContent("입력하지 않으면 본문만 보냅니다.");
  fireEvent.change(screen.getByLabelText("직접 입력 프롬프트"), { target: { value: "  핵심만  " } });
  expect(preview).toHaveTextContent("본문 앞에 “핵심만”를 붙여 보냅니다.");
  fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));
  expect(open.mock.calls[0][0]).toBe(`https://claude.ai/new?q=${encodeURIComponent(`핵심만\n\n${BODY}`)}`);
  fireEvent.click(screen.getByRole("button", { name: "쉽게 설명해줘" }));
  expect(screen.queryByLabelText("직접 입력 프롬프트")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
  expect(screen.getByLabelText("직접 입력 프롬프트")).toHaveValue("");
});

test("긴 본문은 누르기 전부터 안내가 보이고, 열면 전체를 클립보드에 복사한 뒤 빈 탭을 연다 (인수 기준 8, 18)", async () => {
  const long = "가나다라".repeat(1500);
  respond(ok({ markdown: long }));
  render(<Converter />);
  await convert();
  expect(screen.getByText("본문이 길어 열 때 전체를 클립보드에 복사합니다. 열린 탭에 붙여넣으세요.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
  fireEvent.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));
  await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
  expect(writeText).toHaveBeenCalledWith(`요약해줘\n\n${long}`);
  expect(open.mock.calls[0][0]).toBe("https://chatgpt.com/");
  expect(toast.success.mock.calls[0][0]).toContain("본문이 길어 클립보드에 복사했습니다");
});

test("짧은 본문에서는 클립보드 안내가 없다 (인수 기준 18)", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  expect(screen.queryByText(/열 때 전체를 클립보드에 복사합니다/)).not.toBeInTheDocument();
});

test("긴 본문에서 클립보드가 막히면 탭을 열지 않고 실패를 알린다", async () => {
  respond(ok({ markdown: "가나다라".repeat(1500) }));
  writeText.mockRejectedValueOnce(new Error("denied"));
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(open).not.toHaveBeenCalled();
});

test("새 변환에 성공하면 프롬프트 선택이 초기화된다", async () => {
  respond(ok());
  render(<Converter />);
  await convert();
  fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
  respond(ok({ title: "다른 글" }));
  fireEvent.change(screen.getByLabelText("웹 페이지 URL"), { target: { value: "https://b.example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "변환" }));
  await screen.findByRole("heading", { level: 2, name: "다른 글" });
  expect(screen.getByRole("button", { name: "요약해줘" })).toHaveAttribute("aria-pressed", "false");
});
