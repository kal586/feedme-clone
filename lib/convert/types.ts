import type { ConvertErrorCode } from "@/lib/convert/errors";

export type ConversionResult = {
  /** 사용자가 입력한 주소가 아니라 리다이렉트를 따라간 뒤의 최종 주소 */
  url: string;
  title: string;
  author: string | null;
  domain: string;
  wordCount: number;
  markdown: string;
};

export type ConvertResponse =
  | { ok: true; result: ConversionResult }
  | { ok: false; error: { code: ConvertErrorCode; title: string; message: string } };
