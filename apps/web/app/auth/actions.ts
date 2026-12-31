'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

function getSafeError(error: string) {
  return encodeURIComponent(error);
}

export async function signInWithPassword(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    redirect('/login?error=' + getSafeError('Email dan password wajib diisi.'));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect('/login?error=' + getSafeError('Email atau password tidak valid.'));
  }

  redirect('/dashboard');
}

export async function signUpWithPassword(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || password.length < 8) {
    redirect('/signup?error=' + getSafeError('Isi email dan password minimal 8 karakter.'));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: new URL('/auth/callback?next=/dashboard', process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').toString(),
    },
  });

  if (error) {
    redirect('/signup?error=' + getSafeError(error.message));
  }

  redirect('/login?message=' + getSafeError('Pendaftaran berhasil. Periksa email untuk verifikasi jika diminta.'));
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: new URL('/auth/callback?next=/dashboard', origin).toString(),
    },
  });

  if (error || !data.url) {
    redirect('/login?error=' + getSafeError('Google sign-in belum tersedia. Periksa konfigurasi provider di Supabase.'));
  }

  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
