import { expect, test } from "vitest";
import { formatSavedDate } from "@/lib/saved/format";

const now = new Date("2026-12-16T05:00:00Z");

test("올해 저장한 글은 월과 일만 보여 준다", () => {
  expect(formatSavedDate("2026-12-15T03:00:00Z", now)).toBe("12월 15일");
});

test("지난해 이전에 저장한 글은 연도를 붙인다", () => {
  expect(formatSavedDate("2025-11-03T03:00:00Z", now)).toBe("2025년 11월 3일");
});

test("날짜 경계는 한국 시간 기준이다", () => {
  // UTC 12-14 16:00은 한국 시간으로 12-15 01:00이다.
  expect(formatSavedDate("2026-12-14T16:00:00Z", now)).toBe("12월 15일");
});
