import { redirect } from 'next/navigation';
import { signOut } from '@/app/auth/actions';
import { createClient } from '@/lib/supabase/server';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect('/login');
  }

  const email = typeof data.claims.email === 'string' ? data.claims.email : 'Signed-in user';

  return (
    <main className="min-h-screen bg-zinc-950 px-6 py-12 text-zinc-100">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">Operations Workspace</p>
            <h1 className="mt-2 text-2xl font-semibold">Dashboard</h1>
          </div>
          <form action={signOut}><button className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/5">Sign out</button></form>
        </header>
        <section className="mt-10 rounded-2xl border border-white/10 bg-zinc-900 p-6">
          <p className="text-sm text-zinc-400">Authenticated as</p>
          <p className="mt-2 text-lg font-medium">{email}</p>
          <p className="mt-4 text-sm text-zinc-500">Your session is verified on the server using Supabase Auth claims.</p>
        </section>
      </div>
    </main>
  );
}
