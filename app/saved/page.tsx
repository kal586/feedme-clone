import { BookmarkIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteButton } from "@/components/saved/delete-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { formatSavedDate } from "@/lib/saved/format";
import { createClient } from "@/lib/supabase/server";

// 목록에 보이는 최대 건수. 페이지네이션은 보류한 항목이다(spec).
const LIST_LIMIT = 200;

export default async function SavedPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login?next=/saved");

  const { data: rows, error } = await supabase
    .from("saved_articles")
    .select("id, title, author, domain, saved_at")
    .order("saved_at", { ascending: false })
    .limit(LIST_LIMIT);
  // 조회 실패를 빈 목록으로 보이게 하면 저장한 글이 사라진 것처럼 보인다. 오류 화면으로 보낸다.
  if (error) throw new Error(error.message);
  const articles = rows ?? [];

  return (
    <main className="@container mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 pt-6 pb-12">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-semibold tracking-tight @max-[520px]:text-[22px]">저장한 글</h1>
        <p className="text-[15px] break-keep text-muted-foreground">
          변환한 글 중 직접 저장한 글을 저장한 시점 그대로 다시 볼 수 있습니다.
        </p>
      </div>

      {articles.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle className="break-keep">아직 저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription className="break-keep">변환한 글에서 저장을 누르면 여기에 모입니다.</EmptyDescription>
          </EmptyHeader>
          <Link href="/" className={buttonVariants()}>
            변환하러 가기
          </Link>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-muted-foreground">{articles.length.toLocaleString("ko-KR")}개</span>
          <Card className="gap-0 py-0">
            <ul>
              {articles.map((a) => (
                <li key={a.id} className="flex items-center gap-2 py-1 pr-2.5 not-first:border-t">
                  <Link href={`/saved/${a.id}`} className="group flex min-w-0 flex-1 flex-col gap-1.5 rounded-lg py-3.5 pr-2 pl-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 @max-[520px]:pl-4">
                    <h3 className="line-clamp-2 text-[15.5px] leading-snug font-semibold break-keep wrap-anywhere group-hover:underline group-hover:underline-offset-3">
                      {a.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground">
                      {a.author && (
                        <>
                          <span>{a.author}</span>
                          <span aria-hidden className="opacity-50">·</span>
                        </>
                      )}
                      <span>{a.domain}</span>
                      <span aria-hidden className="opacity-50">·</span>
                      <span>{formatSavedDate(a.saved_at)} 저장</span>
                    </div>
                  </Link>
                  <DeleteButton id={a.id} title={a.title} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </main>
  );
}
