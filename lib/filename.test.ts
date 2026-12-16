import { expect, test } from "vitest";
import { markdownFileName } from "@/lib/filename";

test("제목에서 파일 이름을 만든다 (인수 기준 6)", () => {
  expect(markdownFileName("File over app", "stephango.com")).toBe("File over app.md");
});

test("파일 이름에 쓸 수 없는 문자를 제거한다", () => {
  expect(markdownFileName('a/b\\c:d*e?f"g<h>i|j', "x.com")).toBe("abcdefghij.md");
});

test("제목이 없거나 제거 후 비면 도메인을 쓴다", () => {
  expect(markdownFileName(null, "ko.wikipedia.org")).toBe("ko.wikipedia.org.md");
  expect(markdownFileName("  ", "x.com")).toBe("x.com.md");
  expect(markdownFileName("???", "x.com")).toBe("x.com.md");
});
