import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { hasPageSession } from '@/lib/server-session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Masuk — Urus Chat' };

export default async function LoginPage() {
  if (await hasPageSession()) redirect('/');
  return <LoginForm />;
}
