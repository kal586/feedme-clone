import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExportToolbar } from "@/components/converter/export-toolbar";
import { MarkdownView } from "@/components/converter/markdown-view";
import { ResultHeader } from "@/components/converter/result-header";
import { DeleteButton } from "@/components/saved/delete-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatSavedDate } from "@/lib/saved/format";
import { createClient } from "@/lib/supabase/server";

export default async function SavedArticlePage({ params }: PageProps<"/saved/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect(`/auth/login?next=/saved/${id}`);

  // 소유자 전용 정책 때문에 남의 글과 없는 글은 둘 다 0행이다. id가 uuid 형식이 아니어도 오류 대신 없는 글로 본다.
  const { data: row, error } = await supabase
    .from("saved_articles")
    .select("id, url, title, author, domain, word_count, markdown, saved_at")
    .eq("id", id)
    .maybeSingle();
  // 22P02(uuid 형식 오류)만 없는 글로 본다. 그 밖의 오류는 오류 화면으로 보낸다.
  if (error && error.code !== "22P02") throw new Error(error.message);
  if (!row) notFound();

  const result = { url: row.url, title: row.title, author: row.author, domain: row.domain, wordCount: row.word_count, markdown: row.markdown };

  return (
    <main className="@container mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 pt-3 pb-12">
      <div className="flex items-center justify-between gap-2">
        <Link href="/saved" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ChevronLeftIcon />
          저장한 글
        </Link>
        <DeleteButton id={row.id} title={row.title} redirectTo="/saved" label="삭제" />
      </div>
      <div className="flex flex-col gap-4">
        <ResultHeader result={result} extraMeta={<span>{`${formatSavedDate(row.saved_at)}에 저장한 내용`}</span>} />
        <ExportToolbar result={result} />
        <Card className="px-8 py-7 @max-[520px]:px-4.5 @max-[520px]:py-5">
          <MarkdownView markdown={result.markdown} />
        </Card>
      </div>
    </main>
  );
}
