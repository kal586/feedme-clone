"use client";

import { BookmarkIcon, Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ConversionResult } from "@/lib/convert/types";

type Props = {
  result: ConversionResult;
  /** 저장을 시작할 때 null, 실패했을 때 사용자에게 보일 문구로 호출한다. */
  onError: (message: string | null) => void;
};

type Status = "idle" | "saving" | "saved";

const FAILURE_MESSAGE = {
  unauthorized: "로그인이 풀렸습니다. 다시 로그인한 뒤 저장해 주세요.",
  "too-large": "본문이 5MB를 넘어 저장할 수 없습니다.",
  default: "연결이 불안정합니다. 잠시 후 다시 시도해 주세요. 변환 결과는 그대로 남아 있습니다.",
} as const;

export function SaveButton({ result, onError }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");

  async function save() {
    const wasSaved = status === "saved";
    setStatus("saving");
    onError(null);
    const { url, title, author, domain, wordCount, markdown } = result;
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, title, author, domain, wordCount, markdown }),
      });
      const body = (await res.json()) as { ok: true; created: boolean } | { ok: false; code: string };
      if (!body.ok) {
        setStatus(wasSaved ? "saved" : "idle");
        onError(FAILURE_MESSAGE[body.code as keyof typeof FAILURE_MESSAGE] ?? FAILURE_MESSAGE.default);
        return;
      }
      setStatus("saved");
      toast.success(body.created ? "저장했습니다" : "최신 내용으로 갱신했습니다", {
        description: body.created ? "저장한 글 목록에서 다시 볼 수 있습니다." : "이미 저장한 글이라 같은 항목을 덮어썼습니다.",
        action: { label: "저장한 글 보기", onClick: () => router.push("/saved") },
      });
    } catch {
      setStatus(wasSaved ? "saved" : "idle");
      onError(FAILURE_MESSAGE.default);
    }
  }

  if (status === "saving") {
    return (
      <Button variant="outline" size="sm" disabled>
        <Loader2Icon className="animate-spin" />
        저장 중
      </Button>
    );
  }
  const saved = status === "saved";
  return (
    <Button variant={saved ? "secondary" : "outline"} size="sm" onClick={save}>
      <BookmarkIcon className={saved ? "fill-current" : undefined} />
      {saved ? "저장됨" : "저장"}
    </Button>
  );
}
