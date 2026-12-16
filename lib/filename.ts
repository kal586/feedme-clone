// 윈도우·macOS·리눅스 어디서나 파일 이름에 쓸 수 없는 문자와 제어 문자
const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f]/g;

export function markdownFileName(title: string | null, domain: string): string {
  const cleaned = (title ?? "").replace(FORBIDDEN, "").trim();
  return `${cleaned || domain}.md`;
}
