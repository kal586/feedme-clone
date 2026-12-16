import { SignUpForm } from "@/components/auth/sign-up-form";

export default async function Page({ searchParams }: PageProps<"/auth/sign-up">) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 items-center px-4 py-10">
      <div className="w-full">
        <SignUpForm next={typeof next === "string" ? next : undefined} />
      </div>
    </div>
  );
}
