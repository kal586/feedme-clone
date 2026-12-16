export type ConvertErrorCode =
  | "invalid-url"
  | "blocked-address"
  | "fetch-failed"
  | "not-html"
  | "no-content";

export const ERROR_COPY: Record<
  ConvertErrorCode,
  { title: string; message: string }
> = {
  "invalid-url": {
    title: "주소 형식이 올바르지 않습니다",
    message: "http:// 또는 https://로 시작하는 웹 페이지 주소를 입력하세요.",
  },
  "blocked-address": {
    title: "변환할 수 없는 주소입니다",
    message:
      "내부망이나 로컬 주소(localhost, 192.168.x.x 등)는 보안상 가져오지 않습니다. 공개된 웹 페이지 주소를 입력하세요.",
  },
  "fetch-failed": {
    title: "페이지를 가져오지 못했습니다",
    message:
      "사이트가 응답하지 않거나 요청을 막았습니다. 주소를 확인하고 다시 시도하세요.",
  },
  "not-html": {
    title: "웹 페이지가 아닙니다",
    message:
      "PDF나 이미지 같은 파일은 변환하지 않습니다. HTML 웹 페이지 주소를 입력하세요.",
  },
  "no-content": {
    title: "본문을 찾지 못했습니다",
    message:
      "로그인이 필요하거나 JavaScript로 그려지는 페이지일 수 있습니다. 다른 주소를 시도하세요.",
  },
};

export class ConvertError extends Error {
  constructor(public readonly code: ConvertErrorCode) {
    super(code);
    this.name = "ConvertError";
  }
}
