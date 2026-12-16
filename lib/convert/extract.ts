import { JSDOM } from "jsdom";
import { Defuddle } from "defuddle/node";
import { ConvertError } from "@/lib/convert/errors";

export type Extracted = {
  title: string;
  author: string | null;
  domain: string;
  wordCount: number;
  markdown: string;
};

export async function extractMarkdown(html: string, url: string): Promise<Extracted> {
  // 외부 페이지의 스크립트는 실행하지 않는다(jsdom 기본값). 스타일시트도 불러오지 않는다.
  const dom = new JSDOM(html, { url });
  try {
    const result = await Defuddle(dom, url, { markdown: true });
    const markdown = (result.content ?? "").trim();
    if (!markdown) throw new ConvertError("no-content");
    const domain = result.domain || new URL(url).hostname.replace(/^www\./, "");
    return {
      title: result.title?.trim() || domain,
      author: result.author?.trim() || null,
      domain,
      wordCount: result.wordCount,
      markdown,
    };
  } finally {
    dom.window.close();
  }
}
