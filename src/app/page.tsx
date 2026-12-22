import { getSession } from '@/lib/auth/session';
import { loadShopBootstrap } from '@/lib/bootstrap';
import { PosApp } from '@/components/pos/PosApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialBootstrap = null;
  try {
    const session = await getSession();
    initialBootstrap = session ? await loadShopBootstrap(session) : null;
  } catch (err) {
    console.error('SSR bootstrap failed:', err);
  }

  return <PosApp initialBootstrap={initialBootstrap} />;
}
