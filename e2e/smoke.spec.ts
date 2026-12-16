import { expect, test } from "@playwright/test";

const BODY = ["첫 문단입니다.[^1]", "", "| 항목 | 값 |", "| --- | --- |", "| 가 | 1 |", "", "[^1]: 각주 내용", "", ...Array.from({ length: 60 }, (_, i) => `문단 ${i + 1}. ${"본문 ".repeat(40)}\n`)].join("\n");

test.beforeEach(async ({ page }) => {
  // 서버는 내부 주소를 막으므로 변환 API는 가짜로 대체한다. 실제 추출은 단위 테스트가 다룬다.
  await page.route("**/api/convert", (route) =>
    route.fulfill({
      json: { ok: true, result: { url: "https://blog.example.com/post", title: "글 제목", author: "박서연", domain: "blog.example.com", wordCount: 1284, markdown: BODY } },
    }),
  );
});

test("첫 화면에 한국어 제목과 빈 상태가 보인다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/feedme/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Markdown");
  await expect(page.getByText("아직 변환한 페이지가 없습니다")).toBeVisible();
});

test("변환하면 결과가 보이고, 스크롤해도 툴바가 위쪽에 붙어 있다 (인수 기준 19)", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("웹 페이지 URL").fill("https://blog.example.com/post");
  await page.getByRole("button", { name: "변환", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "글 제목" })).toBeVisible();
  await page.mouse.wheel(0, 100000);
  const toolbar = page.getByRole("button", { name: "복사하기" });
  await expect(toolbar).toBeInViewport();
  await expect(page.getByRole("button", { name: "Claude로 열기" })).toBeInViewport();
  const box = await toolbar.boundingBox();
  expect(box!.y).toBeLessThan(40);
});

test("모바일 폭에서도 내보내기 버튼 네 개가 한 줄에 보인다 (인수 기준 14, 19)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByLabel("웹 페이지 URL").fill("https://blog.example.com/post");
  await page.getByRole("button", { name: "변환", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "글 제목" })).toBeVisible();
  const names = ["복사하기", ".md 다운로드", "ChatGPT로 열기", "Claude로 열기"];
  const ys: number[] = [];
  for (const name of names) {
    const b = page.getByRole("button", { name });
    await expect(b).toBeVisible();
    ys.push(Math.round((await b.boundingBox())!.y));
  }
  expect(new Set(ys).size).toBe(1);
  const last = (await page.getByRole("button", { name: "Claude로 열기" }).boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(375);
});

test("다크 모드 선택은 새로고침 뒤에도 유지된다 (인수 기준 13)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "다크 모드로 전환" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("선택한 적이 없으면 시스템 설정을 따른다 (인수 기준 13)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/dark/);
});
