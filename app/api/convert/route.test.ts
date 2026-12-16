import { beforeEach, expect, test, vi } from "vitest";
import { ConvertError } from "@/lib/convert/errors";

const fetchPage = vi.fn();
const extractMarkdown = vi.fn();
vi.mock("@/lib/convert/fetch-page", () => ({ fetchPage: (...a: unknown[]) => fetchPage(...a) }));
vi.mock("@/lib/convert/extract", () => ({ extractMarkdown: (...a: unknown[]) => extractMarkdown(...a) }));

import { POST } from "@/app/api/convert/route";

const post = (body: unknown) =>
  POST(new Request("http://x/api/convert", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  fetchPage.mockReset();
  extractMarkdown.mockReset();
});

test("성공하면 변환 결과를 돌려준다", async () => {
  fetchPage.mockResolvedValue({ html: "<p>x</p>", finalUrl: "https://ex.com/final" });
  extractMarkdown.mockResolvedValue({ title: "제목", author: null, domain: "ex.com", wordCount: 3, markdown: "본문" });
  const res = await post({ url: " https://ex.com/a " });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({
    ok: true,
    result: { url: "https://ex.com/final", title: "제목", author: null, domain: "ex.com", wordCount: 3, markdown: "본문" },
  });
  expect(fetchPage).toHaveBeenCalledWith("https://ex.com/a");
});

test.each([
  ["invalid-url", 400],
  ["blocked-address", 400],
  ["not-html", 422],
  ["no-content", 422],
  ["fetch-failed", 502],
] as const)("%s 오류는 한국어 문구와 함께 %i로 응답한다 (인수 기준 11)", async (code, status) => {
  fetchPage.mockRejectedValue(new ConvertError(code));
  const res = await post({ url: "https://ex.com/a" });
  expect(res.status).toBe(status);
  const body = await res.json();
  expect(body.ok).toBe(false);
  expect(body.error.code).toBe(code);
  expect(body.error.title).toMatch(/[가-힣]/);
});

test("추출 단계의 no-content도 같은 형식으로 응답한다", async () => {
  fetchPage.mockResolvedValue({ html: "", finalUrl: "https://ex.com/a" });
  extractMarkdown.mockRejectedValue(new ConvertError("no-content"));
  const res = await post({ url: "https://ex.com/a" });
  expect((await res.json()).error.code).toBe("no-content");
});

test("본문이 JSON이 아니거나 url이 문자열이 아니면 invalid-url", async () => {
  for (const b of ["not json", {}, { url: 3 }, { url: "" }]) {
    const res = await post(b);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid-url");
  }
  expect(fetchPage).not.toHaveBeenCalled();
});

test("예기치 못한 예외는 가져오기 실패로 응답하고 상세를 노출하지 않는다", async () => {
  fetchPage.mockRejectedValue(new Error("secret internal detail"));
  const res = await post({ url: "https://ex.com/a" });
  expect(res.status).toBe(502);
  expect(JSON.stringify(await res.json())).not.toContain("secret");
});
