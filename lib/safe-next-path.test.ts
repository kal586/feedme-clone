import { expect, test } from "vitest";
import { safeNextPath } from "@/lib/safe-next-path";

test("같은 사이트 안의 경로는 그대로 쓴다", () => {
  expect(safeNextPath("/settings")).toBe("/settings");
});

test("외부 주소나 비어 있는 값은 기본 경로로 돌린다", () => {
  expect(safeNextPath("https://evil.example")).toBe("/");
  expect(safeNextPath("//evil.example")).toBe("/");
  expect(safeNextPath("/\\evil.example")).toBe("/");
  expect(safeNextPath(null)).toBe("/");
});
