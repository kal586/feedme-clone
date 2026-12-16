// 로그인 뒤 이동할 경로가 같은 사이트 안의 경로일 때만 받아들인다.
export function safeNextPath(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
