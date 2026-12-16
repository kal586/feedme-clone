import type { ConversionResult } from "@/lib/convert/types";

export function ResultHeader({ result }: { result: ConversionResult }) {
  return (
    <div className="flex flex-col gap-1.5 py-1">
      <h2 className="text-[22px] leading-snug font-semibold tracking-tight break-keep wrap-anywhere text-pretty @max-[520px]:text-[19px]">
        {result.title}
      </h2>
      <div data-testid="result-meta" className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground">
        {result.author && (
          <>
            <span>{result.author}</span>
            <span aria-hidden className="opacity-50">·</span>
          </>
        )}
        <a href={result.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-3 wrap-anywhere">
          {result.domain}
        </a>
        <span aria-hidden className="opacity-50">·</span>
        <span>단어 {result.wordCount.toLocaleString("ko-KR")}개</span>
      </div>
    </div>
  );
}
