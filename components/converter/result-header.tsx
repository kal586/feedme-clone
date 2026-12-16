import type { ReactNode } from "react";
import type { ConversionResult } from "@/lib/convert/types";

type Props = {
  result: ConversionResult;
  /** 제목 오른쪽(좁은 화면에서는 메타 줄 아래)에 놓는 동작. */
  action?: ReactNode;
  /** 단어 수 뒤에 붙는 메타 항목. */
  extraMeta?: ReactNode;
};

export function ResultHeader({ result, action, extraMeta }: Props) {
  return (
    <div className="flex items-start justify-between gap-4 py-1 @max-[520px]:flex-col @max-[520px]:gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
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
          {extraMeta && (
            <>
              <span aria-hidden className="opacity-50">·</span>
              {extraMeta}
            </>
          )}
        </div>
      </div>
      {action && <div className="shrink-0 @max-[520px]:w-full @max-[520px]:*:w-full">{action}</div>}
    </div>
  );
}
