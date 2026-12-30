import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySessionToken } from './session-core.mjs';

export async function hasPageSession(): Promise<boolean> {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}
