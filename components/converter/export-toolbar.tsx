"use client";

import { CopyIcon, DownloadIcon, InfoIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ConversionResult } from "@/lib/convert/types";
import { buildExportText, isLongBody, planOpen, promptPreview, type Service } from "@/lib/export";
import { markdownFileName } from "@/lib/filename";

const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"] as const;
const CUSTOM = "custom";
const SERVICE_LABEL: Record<Service, string> = { chatgpt: "ChatGPT", claude: "Claude" };

// 좁은 폭에서는 복사하기와 다운로드를 아이콘만 남긴다.
const ICON_ONLY = "@max-[520px]:w-8 @max-[520px]:px-0";

export function ExportToolbar({ result }: { result: ConversionResult }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [customText, setCustomText] = useState("");

  const isCustom = selected === CUSTOM;
  const prompt = isCustom ? customText.trim() || null : selected;
  const long = isLongBody(result.markdown, prompt);

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(result.markdown);
      toast.success("Markdown을 복사했습니다", { description: `${result.markdown.length.toLocaleString("ko-KR")}자` });
    } catch {
      toast.error("복사하지 못했습니다", { description: "브라우저가 클립보드 접근을 막았습니다." });
    }
  }

  function download() {
    const name = markdownFileName(result.title, result.domain);
    const href = URL.createObjectURL(new Blob([result.markdown], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    toast.success("파일을 내려받았습니다", { description: name });
  }

  async function openIn(service: Service) {
    const label = SERVICE_LABEL[service];
    const text = buildExportText(result.markdown, prompt);
    const plan = planOpen(service, text);
    if (!plan.copy) {
      window.open(plan.url, "_blank", "noopener,noreferrer");
      toast.success(`${label}를 새 탭에서 엽니다`, {
        description: prompt ? `“${prompt}” + 본문이 입력란에 채워집니다.` : "본문이 입력란에 채워집니다.",
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast.error("클립보드에 복사하지 못했습니다", { description: "복사하기 버튼으로 직접 복사한 뒤 붙여넣으세요." });
      return;
    }
    window.open(plan.url, "_blank", "noopener,noreferrer");
    toast.success("본문이 길어 클립보드에 복사했습니다", { description: `새 탭에서 ${label}가 열립니다. 입력란에 붙여넣으세요.` });
  }

  return (
    <Card className="sticky top-0 z-20 gap-2.5 bg-card/90 px-3.5 py-3 backdrop-blur-md">
      <div className="flex flex-nowrap items-center gap-2 @max-[520px]:*:data-[slot=button]:min-w-0">
        <Button variant="outline" size="sm" aria-label="복사하기" className={ICON_ONLY} onClick={copyMarkdown}>
          <CopyIcon />
          <span className="@max-[520px]:hidden">복사하기</span>
        </Button>
        <Button variant="outline" size="sm" aria-label=".md 다운로드" className={ICON_ONLY} onClick={download}>
          <DownloadIcon />
          <span className="@max-[520px]:hidden">.md 다운로드</span>
        </Button>
        <span className="flex-1 @max-[520px]:hidden" />
        <Button size="sm" className="@max-[520px]:min-w-0 @max-[520px]:flex-1 @max-[520px]:px-2" onClick={() => openIn("chatgpt")}>
          ChatGPT로 열기
        </Button>
        <Button variant="outline" size="sm" className="@max-[520px]:min-w-0 @max-[520px]:flex-1 @max-[520px]:px-2" onClick={() => openIn("claude")}>
          Claude로 열기
        </Button>
      </div>
      <Separator />
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <span id="prompt-label" className="text-xs font-medium text-muted-foreground @max-[520px]:hidden">프롬프트</span>
        <ToggleGroup
          aria-labelledby="prompt-label"
          aria-label="프롬프트"
          spacing={1.5}
          value={selected ? [selected] : []}
          onValueChange={(v) => {
            const next = v[0] ?? null;
            setSelected(next);
            if (next !== CUSTOM) setCustomText("");
          }}
          className="min-w-0 flex-1 flex-nowrap overflow-x-auto [scrollbar-width:none]"
        >
          {[...PRESETS, CUSTOM].map((value) => (
            <ToggleGroupItem
              key={value}
              value={value}
              variant="outline"
              className="h-[30px] rounded-full px-3 text-[13px] font-normal aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {value === CUSTOM ? "직접 입력" : value}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {isCustom && (
          <Textarea
            aria-label="직접 입력 프롬프트"
            placeholder="예: 핵심 주장 3가지와 반론을 정리해줘"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            className="basis-full text-[13px]"
            autoFocus
          />
        )}
        <div data-testid="prompt-preview" className="basis-full text-xs leading-normal text-muted-foreground">
          {promptPreview(prompt, isCustom)}
        </div>
      </div>
      {long && (
        <div className="flex gap-1.5 text-xs leading-normal text-muted-foreground">
          <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>본문이 길어 열 때 전체를 클립보드에 복사합니다. 열린 탭에 붙여넣으세요.</span>
        </div>
      )}
    </Card>
  );
}
