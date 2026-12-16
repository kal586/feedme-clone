import { Converter } from "@/components/converter/converter";
import { ThemeToggle } from "@/components/converter/theme-toggle";

export default function Home() {
  return (
    <main className="@container mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 pt-3 pb-12">
      <header className="flex items-center justify-between py-1">
        <div className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <span className="grid size-6 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">md</span>
          feedme
        </div>
        <ThemeToggle />
      </header>
      <div className="flex flex-col gap-2 pt-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight break-keep text-balance @max-[520px]:text-[23px]">
          웹 페이지를 Markdown으로 바꿔 LLM에 바로 넘기세요
        </h1>
        <p className="text-[15px] leading-relaxed break-keep text-muted-foreground">
          URL을 붙여넣으면 본문만 뽑아 Markdown으로 정리합니다. 복사하거나 ChatGPT·Claude로 바로 열 수 있습니다.
        </p>
      </div>
      <Converter />
    </main>
  );
}
