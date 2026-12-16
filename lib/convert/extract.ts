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
    // Read before Defuddle runs, since it may strip nodes from the document.
    const declaresAuthor = hasDeclaredAuthor(dom.window.document);
    const result = await Defuddle(dom, url, { markdown: true });
    const markdown = (result.content ?? "").trim();
    if (!markdown) throw new ConvertError("no-content");
    const domain = result.domain || new URL(url).hostname.replace(/^www\./, "");
    return {
      title: result.title?.trim() || domain,
      author: visibleAuthor(result.author, result.site, declaresAuthor),
      domain,
      wordCount: result.wordCount,
      markdown,
    };
  } finally {
    dom.window.close();
  }
}

const normalize = (value: string) => value.trim().toLowerCase();

/**
 * Hide an author that is only the site name filled in by defuddle (e.g. its
 * Wikipedia extractor sets author = site = "Wikipedia"). Keep it when the page
 * declares a human author itself, as personal sites often use their own name
 * for both.
 */
function visibleAuthor(
  author: string | undefined,
  site: string | undefined,
  declaresAuthor: boolean,
): string | null {
  const value = author?.trim();
  if (!value) return null;
  if (!declaresAuthor && site?.trim() && normalize(value) === normalize(site)) return null;
  return value;
}

function hasDeclaredAuthor(doc: Document): boolean {
  const meta = doc.querySelector(
    'meta[name="author" i][content], meta[property="article:author" i][content]',
  );
  if (meta?.getAttribute("content")?.trim()) return true;
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      if (hasPersonAuthor(JSON.parse(script.textContent ?? ""))) return true;
    } catch {
      // Ignore malformed JSON-LD.
    }
  }
  return false;
}

function hasPersonAuthor(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(hasPersonAuthor);
  if (!node || typeof node !== "object") return false;
  const record = node as Record<string, unknown>;
  if (isPerson(record.author)) return true;
  return hasPersonAuthor(record["@graph"]);
}

function isPerson(author: unknown): boolean {
  if (Array.isArray(author)) return author.some(isPerson);
  if (!author || typeof author !== "object") return false;
  const type = (author as Record<string, unknown>)["@type"];
  return Array.isArray(type) ? type.includes("Person") : type === "Person";
}
