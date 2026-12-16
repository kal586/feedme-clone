import { ERROR_COPY, ConvertError, type ConvertErrorCode } from "@/lib/convert/errors";
import { extractMarkdown } from "@/lib/convert/extract";
import { fetchPage } from "@/lib/convert/fetch-page";
import type { ConvertResponse } from "@/lib/convert/types";

const STATUS: Record<ConvertErrorCode, number> = {
  "invalid-url": 400,
  "blocked-address": 400,
  "not-html": 422,
  "no-content": 422,
  "fetch-failed": 502,
};

function errorResponse(code: ConvertErrorCode) {
  const body: ConvertResponse = { ok: false, error: { code, ...ERROR_COPY[code] } };
  return Response.json(body, { status: STATUS[code] });
}

export async function POST(request: Request) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return errorResponse("invalid-url");
  }
  if (typeof url !== "string" || !url.trim()) return errorResponse("invalid-url");

  try {
    const page = await fetchPage(url.trim());
    const extracted = await extractMarkdown(page.html, page.finalUrl);
    const body: ConvertResponse = { ok: true, result: { url: page.finalUrl, ...extracted } };
    return Response.json(body);
  } catch (error) {
    return errorResponse(error instanceof ConvertError ? error.code : "fetch-failed");
  }
}
