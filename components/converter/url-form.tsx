"use client";

import { Loader2Icon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  loading: boolean;
  invalid: boolean;
};

export function UrlForm({ value, onChange, onSubmit, onClear, loading, invalid }: Props) {
  return (
    <form
      noValidate
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor="url" className="sr-only">웹 페이지 URL</label>
      <div className="flex gap-2 @max-[520px]:flex-col">
        <div className="relative min-w-0 flex-1">
          <Input
            id="url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com/article"
            className="h-10 pr-10"
            value={value}
            disabled={loading}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "url-msg" : undefined}
            onChange={(e) => onChange(e.target.value)}
          />
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="입력 지우기"
              title="지우기"
              disabled={loading}
              className="absolute top-1 right-1 text-muted-foreground"
              onClick={onClear}
            >
              <XIcon />
            </Button>
          )}
        </div>
        <Button type="submit" size="lg" className="px-4.5" disabled={loading}>
          {loading && <Loader2Icon className="animate-spin" />}
          {loading ? "변환 중" : "변환"}
        </Button>
      </div>
      {invalid && (
        <p id="url-msg" className="text-[13px] text-destructive">
          http:// 또는 https://로 시작하는 웹 페이지 주소를 입력하세요.
        </p>
      )}
    </form>
  );
}
