import { expect, test } from "vitest";
import { MAX_MARKDOWN_BYTES, parseSaveInput } from "@/lib/saved/validate";

const valid = {
  url: "https://blog.example.com/post",
  title: "글 제목",
  author: "박서연",
  domain: "blog.example.com",
  wordCount: 1284,
  markdown: "# 본문\n\n내용입니다.",
};

test("올바른 변환 결과는 그대로 통과한다", () => {
  expect(parseSaveInput(valid)).toEqual({ ok: true, value: valid });
});

test("저자가 null이어도 통과한다", () => {
  expect(parseSaveInput({ ...valid, author: null })).toEqual({ ok: true, value: { ...valid, author: null } });
});

test.each([
  ["객체가 아님", "text"],
  ["null", null],
  ["URL 없음", { ...valid, url: undefined }],
  ["http가 아닌 URL", { ...valid, url: "javascript:alert(1)" }],
  ["파싱할 수 없는 URL", { ...valid, url: "not a url" }],
  ["빈 제목", { ...valid, title: "  " }],
  ["빈 본문", { ...valid, markdown: "" }],
  ["도메인 없음", { ...valid, domain: "" }],
  ["저자가 문자열도 null도 아님", { ...valid, author: 3 }],
  ["음수 단어 수", { ...valid, wordCount: -1 }],
  ["소수 단어 수", { ...valid, wordCount: 1.5 }],
])("잘못된 입력은 invalid로 거절한다: %s", (_name, body) => {
  expect(parseSaveInput(body)).toEqual({ ok: false, code: "invalid" });
});

test("본문이 5MB를 넘으면 too-large로 거절한다 (인수 기준 9)", () => {
  // 한글은 글자당 3바이트이므로 글자 수가 아니라 바이트로 센다.
  const markdown = "가".repeat(Math.floor(MAX_MARKDOWN_BYTES / 3) + 1);
  expect(markdown.length).toBeLessThan(MAX_MARKDOWN_BYTES);
  expect(parseSaveInput({ ...valid, markdown })).toEqual({ ok: false, code: "too-large" });
});

test("본문이 정확히 5MB면 통과한다", () => {
  const markdown = "a".repeat(MAX_MARKDOWN_BYTES);
  expect(parseSaveInput({ ...valid, markdown }).ok).toBe(true);
});
