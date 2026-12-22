import { getSession } from '@/lib/auth/session';
import { loadShopBootstrap } from '@/lib/bootstrap';
import { PosApp } from '@/components/pos/PosApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getSession();
  const initialBootstrap = session ? await loadShopBootstrap(session) : null;

  return <PosApp initialBootstrap={initialBootstrap} />;
}
