import { createClient } from '@/utils/supabase/server';
import { MarketClient } from '@/components/market/MarketClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function MarketPage() {
  const supabase = await createClient();

  const [{ data: { session } }, { data: initialItems, error }] = await Promise.all([
    supabase.auth.getSession(),
    supabase
      .from('market_items')
      .select('id, user_id, title, description, price, category, condition, location, images, status, contact_phone, created_at')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  const currentUserId = session?.user?.id;

  if (error) {
    console.error('Fetch error in market/page.tsx:', error);
  }

  return (
    <MarketClient 
      initialItems={initialItems || []} 
      currentUserId={currentUserId}
    />
  );
}
