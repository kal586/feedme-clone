"use client";

import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { deleteSavedArticle } from "@/app/saved/actions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Props = {
  id: string;
  title: string;
  /** 지운 뒤 이동할 경로. 없으면 현재 화면을 새로 고친다. */
  redirectTo?: string;
  /** 있으면 아이콘 대신 글자가 있는 버튼으로 보인다. */
  label?: string;
};

export function DeleteButton({ id, title, redirectTo, label }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    let ok = false;
    try {
      ({ ok } = await deleteSavedArticle(id));
    } catch {
      // 네트워크 오류 등. 아래에서 실패로 알린다.
    } finally {
      setPending(false);
      setOpen(false);
    }
    if (!ok) {
      toast.error("삭제하지 못했습니다", { description: "잠시 후 다시 시도해 주세요." });
      return;
    }
    toast.success("삭제했습니다", { description: "저장한 글 목록에서 사라졌습니다." });
    if (redirectTo) router.push(redirectTo);
    else router.refresh();
  }

  return (
    <>
      {label ? (
        <Button variant="outline" size="sm" aria-label={`삭제: ${title}`} className="text-destructive" onClick={() => setOpen(true)}>
          <Trash2Icon />
          {label}
        </Button>
      ) : (
        <Button variant="ghost" size="icon-sm" aria-label={`삭제: ${title}`} className="text-muted-foreground hover:text-destructive" onClick={() => setOpen(true)}>
          <Trash2Icon />
        </Button>
      )}
      <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이 글을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription className="break-keep wrap-anywhere">
              “{title}” 글을 저장한 글에서 삭제합니다. 원문 페이지는 그대로이지만, 삭제한 글은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>취소</AlertDialogCancel>
            <Button variant="destructive" disabled={pending} onClick={confirm}>
              삭제
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
