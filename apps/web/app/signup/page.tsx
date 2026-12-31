import Link from 'next/link';
import { signUpWithPassword } from '@/app/auth/actions';

type SignupPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 py-12 text-zinc-100">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">Operations Workspace</p>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-2 text-sm text-zinc-400">Set up your account to get started.</p>
        {params.error && <p role="alert" className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{params.error}</p>}
        <form action={signUpWithPassword} className="mt-7 space-y-4">
          <label className="block text-sm text-zinc-300">
            Email
            <input name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-lg border border-white/10 bg-zinc-950 px-4 py-3 outline-none transition focus:border-amber-400" />
          </label>
          <label className="block text-sm text-zinc-300">
            Password
            <input name="password" type="password" autoComplete="new-password" minLength={8} required className="mt-2 w-full rounded-lg border border-white/10 bg-zinc-950 px-4 py-3 outline-none transition focus:border-amber-400" />
          </label>
          <button className="w-full rounded-lg bg-amber-400 px-4 py-3 font-semibold text-zinc-950 transition hover:bg-amber-300">Create account</button>
        </form>
        <p className="mt-7 text-center text-sm text-zinc-400">Already registered? <Link href="/login" className="font-medium text-amber-400 hover:text-amber-300">Sign in</Link></p>
      </section>
    </main>
  );
}
