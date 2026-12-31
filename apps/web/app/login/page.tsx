import Link from 'next/link';
import { signInWithGoogle, signInWithPassword } from '@/app/auth/actions';

type LoginPageProps = {
  searchParams: Promise<{ error?: string; message?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 py-12 text-zinc-100">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">Operations Workspace</p>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-2 text-sm text-zinc-400">Sign in to continue to your workspace.</p>

        {params.error && <p role="alert" className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{params.error}</p>}
        {params.message && <p className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{params.message}</p>}

        <form action={signInWithPassword} className="mt-7 space-y-4">
          <label className="block text-sm text-zinc-300">
            Email
            <input name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-lg border border-white/10 bg-zinc-950 px-4 py-3 outline-none transition focus:border-amber-400" />
          </label>
          <label className="block text-sm text-zinc-300">
            Password
            <input name="password" type="password" autoComplete="current-password" required className="mt-2 w-full rounded-lg border border-white/10 bg-zinc-950 px-4 py-3 outline-none transition focus:border-amber-400" />
          </label>
          <button className="w-full rounded-lg bg-amber-400 px-4 py-3 font-semibold text-zinc-950 transition hover:bg-amber-300">Sign in</button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-500"><span className="h-px flex-1 bg-white/10" />OR<span className="h-px flex-1 bg-white/10" /></div>
        <form action={signInWithGoogle}>
          <button className="w-full rounded-lg border border-white/15 px-4 py-3 text-sm font-medium transition hover:bg-white/5">Continue with Google</button>
        </form>
        <p className="mt-7 text-center text-sm text-zinc-400">New here? <Link href="/signup" className="font-medium text-amber-400 hover:text-amber-300">Create an account</Link></p>
      </section>
    </main>
  );
}
