import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  // Already signed in, or no password is set at all: there is nothing to do here.
  if (await isAdmin()) redirect("/");
  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <div className="flex flex-col justify-between gap-8 bg-up px-5 py-6 text-white sm:px-10 md:py-10">
        <Logo />
        <p className="max-w-[20ch] text-[clamp(1.75rem,4vw,3rem)] leading-tight font-bold">Know when your website stops working.</p>
      </div>
      <div className="flex items-start px-5 py-10 sm:px-10 md:items-center">
        <div className="w-full max-w-sm">
          <h1 className="pb-6 text-3xl font-bold">Sign in</h1>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
