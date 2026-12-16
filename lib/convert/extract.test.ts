import { expect, test } from "vitest";
import { extractMarkdown } from "@/lib/convert/extract";
import { ConvertError } from "@/lib/convert/errors";

const body = "lorem ipsum dolor sit amet ".repeat(40);
const page = (inner: string, head = "") =>
  `<html><head><title>글 제목</title>${head}</head><body><article><h1>글 제목</h1>${inner}</article></body></html>`;

test("제목·저자·도메인·단어 수·Markdown을 뽑는다 (인수 기준 1)", async () => {
  const r = await extractMarkdown(
    page(`<p>${body}</p>`, '<meta name="author" content="Steph Ango">'),
    "https://stephango.com/file-over-app",
  );
  expect(r.title).toBe("글 제목");
  expect(r.author).toBe("Steph Ango");
  expect(r.domain).toBe("stephango.com");
  expect(r.wordCount).toBeGreaterThan(100);
  expect(r.markdown).toContain("lorem ipsum");
});

test("각주와 표를 GFM으로 내보낸다 (인수 기준 2)", async () => {
  const r = await extractMarkdown(
    page(
      `<p>본문<sup id="fnref:1"><a href="#fn:1">1</a></sup> ${body}</p>
       <table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table>
       <div class="footnotes"><ol><li id="fn:1">주석</li></ol></div>`,
    ),
    "https://ex.com/a",
  );
  expect(r.markdown).toContain("[^1]");
  expect(r.markdown).toContain("[^1]: 주석");
  expect(r.markdown).toContain("| a | b |");
});

test("저자가 없으면 null (인수 기준 16)", async () => {
  const r = await extractMarkdown(page(`<p>${body}</p>`), "https://ex.com/a");
  expect(r.author).toBeNull();
});

test("본문이 비어 있으면 no-content 오류 (인수 기준 11)", async () => {
  await expect(
    extractMarkdown("<html><body></body></html>", "https://ex.com/a"),
  ).rejects.toMatchObject({ code: "no-content" });
  await expect(extractMarkdown("<html><body></body></html>", "https://ex.com/a")).rejects.toBeInstanceOf(ConvertError);
});

const site = (name: string) => `<meta property="og:site_name" content="${name}">`;
const ldAuthor = (type: string, name: string) =>
  `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    author: { "@type": type, name },
  })}</script>`;

test("저자 정보 없이 사이트 이름이 저자로 채워지면 숨긴다 (인수 기준 16)", async () => {
  // defuddle's Wikipedia extractor (#mw-content-text) hardcodes author = site = "Wikipedia".
  const html = `<html><head><title>Markdown - Wikipedia</title>
    <meta property="og:title" content="Markdown - Wikipedia">
    ${ldAuthor("Organization", "Contributors to Wikimedia projects")}</head>
    <body><div id="mw-content-text"><p>${body}</p></div></body></html>`;
  const r = await extractMarkdown(html, "https://en.wikipedia.org/wiki/Markdown");
  expect(r.author).toBeNull();
});

test("사이트 이름과 같아도 meta author가 있으면 저자를 보여 준다 (인수 기준 1·16)", async () => {
  const r = await extractMarkdown(
    page(`<p>${body}</p>`, site("Steph Ango") + '<meta name="author" content="Steph Ango">'),
    "https://stephango.com/file-over-app",
  );
  expect(r.author).toBe("Steph Ango");
});

test("사이트 이름과 같아도 article:author가 있으면 저자를 보여 준다", async () => {
  const r = await extractMarkdown(
    page(`<p>${body}</p>`, site("김도윤") + '<meta property="article:author" content="김도윤">'),
    "https://doyun.dev/post",
  );
  expect(r.author).toBe("김도윤");
});

test("사이트 이름과 같아도 schema.org Person 저자가 있으면 보여 준다", async () => {
  const r = await extractMarkdown(
    page(`<p>${body}</p>`, site("Steph Ango") + ldAuthor("Person", "Steph Ango")),
    "https://stephango.com/file-over-app",
  );
  expect(r.author).toBe("Steph Ango");
});

test("저자가 사이트 이름과 다르면 그대로 보여 준다", async () => {
  const r = await extractMarkdown(
    page(`<p>${body}</p>`, site("Simon Willison’s Weblog") + '<meta name="author" content="Simon Willison">'),
    "https://simonwillison.net/2024/Dec/31/llms-in-2024/",
  );
  expect(r.author).toBe("Simon Willison");
});
