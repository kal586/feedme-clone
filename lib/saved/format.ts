const TIME_ZONE = "Asia/Seoul";

function parts(date: Date) {
  const f = new Intl.DateTimeFormat("ko-KR", { timeZone: TIME_ZONE, year: "numeric", month: "numeric", day: "numeric" });
  const get = (type: string) => Number(f.formatToParts(date).find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

// 올해 저장한 글은 "12월 15일", 그 밖에는 "2025년 11월 3일". 날짜 경계는 한국 시간이다.
export function formatSavedDate(iso: string, now: Date = new Date()): string {
  const saved = parts(new Date(iso));
  const md = `${saved.month}월 ${saved.day}일`;
  return saved.year === parts(now).year ? md : `${saved.year}년 ${md}`;
}
