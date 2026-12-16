export const MAX_MARKDOWN_BYTES = 5 * 1024 * 1024;

export type SaveInput = {
  url: string;
  title: string;
  author: string | null;
  domain: string;
  wordCount: number;
  markdown: string;
};

export type ParseResult = { ok: true; value: SaveInput } | { ok: false; code: "invalid" | "too-large" };

const INVALID = { ok: false, code: "invalid" } as const;

function isHttpUrl(raw: string): boolean {
  try {
    const { protocol } = new URL(raw);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const isFilled = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

export function parseSaveInput(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) return INVALID;
  const { url, title, author, domain, wordCount, markdown } = body as Record<string, unknown>;

  if (!isFilled(url) || !isHttpUrl(url)) return INVALID;
  if (!isFilled(title) || !isFilled(domain) || !isFilled(markdown)) return INVALID;
  if (author !== null && typeof author !== "string") return INVALID;
  if (typeof wordCount !== "number" || !Number.isInteger(wordCount) || wordCount < 0) return INVALID;
  if (new TextEncoder().encode(markdown).length > MAX_MARKDOWN_BYTES) return { ok: false, code: "too-large" };

  return { ok: true, value: { url, title, author, domain, wordCount, markdown } };
}
