import Link from "next/link";
import { NavLink } from "@/components/nav-link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/converter/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  return (
    <header className="mx-auto flex w-full max-w-[960px] items-center justify-between px-4 pt-3 pb-1">
      <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
        <span className="grid size-6 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">md</span>
        feedme
      </Link>
      <nav className="flex items-center gap-1">
        {signedIn ? (
          <>
            <NavLink href="/saved">저장한 글</NavLink>
            <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>설정</Link>
            <SignOutButton />
          </>
        ) : (
          <Link href="/auth/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>로그인</Link>
        )}
        <ThemeToggle />
      </nav>
    </header>
  );
}
