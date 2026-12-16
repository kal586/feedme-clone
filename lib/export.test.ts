import { expect, test } from "vitest";
import { SAFE_URL_LENGTH, buildExportText, isLongBody, planOpen, promptPreview } from "@/lib/export";

test("프롬프트가 있으면 '프롬프트 + 빈 줄 + 본문' (인수 기준 7)", () => {
  expect(buildExportText("본문", "요약해줘")).toBe("요약해줘\n\n본문");
});

test("프롬프트가 없으면 본문만 (인수 기준 9)", () => {
  expect(buildExportText("본문", null)).toBe("본문");
});

test("안전 길이 이내면 쿼리를 채운 URL로 연다", () => {
  const text = "요약해줘\n\n본문 & 특수문자";
  const chatgpt = planOpen("chatgpt", text);
  expect(chatgpt.copy).toBe(false);
  expect(chatgpt.url).toBe(`https://chatgpt.com/?q=${encodeURIComponent(text)}`);
  const claude = planOpen("claude", text);
  expect(claude.url).toBe(`https://claude.ai/new?q=${encodeURIComponent(text)}`);
});

test("인코딩한 전체 URL이 8,000자를 넘으면 빈 탭 + 클립보드 폴백 (인수 기준 8)", () => {
  const long = "가".repeat(2000); // 인코딩하면 한 글자당 9자
  const plan = planOpen("claude", long);
  expect(plan.copy).toBe(true);
  expect(plan.url).toBe("https://claude.ai/new");
});

test("정확히 안전 길이인 URL은 폴백하지 않는다", () => {
  const prefix = "https://chatgpt.com/?q=";
  const text = "a".repeat(SAFE_URL_LENGTH - prefix.length);
  expect(planOpen("chatgpt", text).copy).toBe(false);
  expect(planOpen("chatgpt", text + "a").copy).toBe(true);
});

test("isLongBody는 열기 전에 안내를 보일지 결정한다 (인수 기준 18)", () => {
  expect(isLongBody("짧은 본문", null)).toBe(false);
  expect(isLongBody("가".repeat(2000), null)).toBe(true);
});

test("isLongBody는 두 서비스 중 더 긴 쪽 기준이다", () => {
  const text = "a".repeat(SAFE_URL_LENGTH - "https://claude.ai/new?q=".length);
  // claude 접두어가 chatgpt보다 길어서 claude 쪽이 먼저 넘친다
  expect(planOpen("claude", text).copy).toBe(false);
  expect(planOpen("claude", text + "a").copy).toBe(true);
  expect(isLongBody(text + "a", null)).toBe(true);
});

test("미리보기 문구 (인수 기준 17)", () => {
  expect(promptPreview(null, false)).toBe("프롬프트 없이 본문만 보냅니다.");
  expect(promptPreview("요약해줘", false)).toBe("본문 앞에 “요약해줘”를 붙여 보냅니다.");
  expect(promptPreview(null, true)).toBe("입력하지 않으면 본문만 보냅니다.");
  expect(promptPreview("내 문장", true)).toBe("본문 앞에 “내 문장”를 붙여 보냅니다.");
});
