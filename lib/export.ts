/** 인코딩한 전체 URL의 안전 길이(가정값). 넘으면 클립보드로 넘긴다. */
export const SAFE_URL_LENGTH = 8000;

export type Service = "chatgpt" | "claude";

const ENDPOINTS: Record<Service, { open: string; query: string }> = {
  chatgpt: { open: "https://chatgpt.com/", query: "https://chatgpt.com/?q=" },
  claude: { open: "https://claude.ai/new", query: "https://claude.ai/new?q=" },
};

export function buildExportText(body: string, prompt: string | null): string {
  return prompt ? `${prompt}\n\n${body}` : body;
}

/** 쿼리를 채울 수 있으면 채운 URL, 너무 길면 빈 입력란 URL과 함께 클립보드 복사가 필요하다고 알린다. */
export function planOpen(service: Service, text: string): { url: string; copy: boolean } {
  const filled = ENDPOINTS[service].query + encodeURIComponent(text);
  if (filled.length <= SAFE_URL_LENGTH) return { url: filled, copy: false };
  return { url: ENDPOINTS[service].open, copy: true };
}

/** 열기 버튼을 누르기 전에 클립보드 안내를 보일지. 두 서비스 중 하나라도 폴백하면 보인다. */
export function isLongBody(body: string, prompt: string | null): boolean {
  const text = buildExportText(body, prompt);
  return (["chatgpt", "claude"] as const).some((s) => planOpen(s, text).copy);
}

export function promptPreview(prompt: string | null, custom: boolean): string {
  if (prompt) return `본문 앞에 “${prompt}”를 붙여 보냅니다.`;
  return custom ? "입력하지 않으면 본문만 보냅니다." : "프롬프트 없이 본문만 보냅니다.";
}
