"use client";

import { BookmarkIcon, CircleAlertIcon, Link2Icon, Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ExportToolbar } from "@/components/converter/export-toolbar";
import { MarkdownView } from "@/components/converter/markdown-view";
import { SaveButton } from "@/components/converter/save-button";
import { ResultHeader } from "@/components/converter/result-header";
import { UrlForm } from "@/components/converter/url-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ERROR_COPY } from "@/lib/convert/errors";
import type { ConversionResult, ConvertResponse } from "@/lib/convert/types";

type ErrorInfo = { title: string; message: string };

function isHttpUrl(raw: string): boolean {
  try {
    const { protocol } = new URL(raw.trim());
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

async function requestConversion(url: string): Promise<ConvertResponse> {
  try {
    const res = await fetch("/api/convert", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
    });
    return (await res.json()) as ConvertResponse;
  } catch {
    return { ok: false, error: { code: "fetch-failed", ...ERROR_COPY["fetch-failed"] } };
  }
}

export function Converter({ signedIn = false }: { signedIn?: boolean }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<ErrorInfo | null>(null);
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // 새 결과가 나올 때마다 툴바를 새로 만들어 프롬프트 선택과 직접 입력 문장을 비운다.
  const [generation, setGeneration] = useState(0);

  async function submit() {
    if (loading) return;
    setError(null);
    setSaveError(null);
    if (!isHttpUrl(url)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setLoading(true);
    const res = await requestConversion(url.trim());
    setLoading(false);
    if (res.ok) {
      setResult(res.result);
      setGeneration((g) => g + 1);
    } else {
      setError(res.error);
    }
  }

  function clear() {
    setUrl("");
    setInvalid(false);
    setError(null);
    setSaveError(null);
    setResult(null);
    setGeneration((g) => g + 1);
  }

  return (
    <div className="@container flex flex-col gap-6">
      <UrlForm
        value={url}
        onChange={(v) => {
          setUrl(v);
          setInvalid(false);
        }}
        onSubmit={submit}
        onClear={clear}
        loading={loading}
        invalid={invalid}
      />

      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{error.title}</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      {saveError && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>저장하지 못했습니다</AlertTitle>
          <AlertDescription>{saveError}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <LoadingState />
      ) : result ? (
        <div className="flex flex-col gap-4">
          <ResultHeader result={result} action={signedIn ? <SaveButton key={generation} result={result} onError={setSaveError} /> : undefined} />
          {!signedIn && (
            <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-[13px] text-muted-foreground">
              <BookmarkIcon className="size-4 shrink-0" />
              <span className="break-keep">로그인하면 이 글을 저장해 두고 나중에 다시 볼 수 있습니다.</span>
              <Link href="/auth/login?next=%2F" className="ml-auto font-medium whitespace-nowrap text-foreground underline underline-offset-3">
                로그인
              </Link>
            </div>
          )}
          <ExportToolbar key={generation} result={result} />
          <Card className="px-8 py-7 @max-[520px]:px-4.5 @max-[520px]:py-5">
            <MarkdownView markdown={result.markdown} />
          </Card>
        </div>
      ) : (
        <EmptyState />
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Link2Icon />
        </EmptyMedia>
        <EmptyTitle className="break-keep">아직 변환한 페이지가 없습니다</EmptyTitle>
        <EmptyDescription className="break-keep">블로그 글, 뉴스 기사, 문서 페이지의 주소를 붙여넣어 보세요.</EmptyDescription>
      </EmptyHeader>
      <div className="flex flex-wrap justify-center gap-1.5">
        <Badge variant="outline">복사하기</Badge>
        <Badge variant="outline">.md 다운로드</Badge>
        <Badge variant="outline">ChatGPT·Claude로 열기</Badge>
      </div>
    </Empty>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-col gap-4" role="status">
      <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" />
        페이지를 가져와 본문을 추출하는 중입니다…
      </div>
      <Skeleton className="h-[26px] w-[72%]" />
      <Skeleton className="h-3.5 w-[38%]" />
      <Card className="gap-3 px-8 py-7">
        <Skeleton className="h-3.5" />
        <Skeleton className="h-3.5 w-[94%]" />
        <Skeleton className="h-3.5 w-[88%]" />
        <Skeleton className="h-3.5 w-[60%]" />
        <Skeleton className="mt-3 h-[18px] w-[40%]" />
        <Skeleton className="h-3.5" />
        <Skeleton className="h-3.5 w-[82%]" />
      </Card>
    </div>
  );
}
