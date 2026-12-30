import { redirect } from 'next/navigation';
import { UrusChatApp } from '@/components/UrusChatApp';
import { hasPageSession } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // Lapis kedua selain proxy.ts.
  if (!(await hasPageSession())) redirect('/login');
  return <UrusChatApp />;
}
