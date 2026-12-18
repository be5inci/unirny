import { cache } from 'react';
import { createClient } from '@/utils/supabase/server';
import { isAdminPlatformRole, isStaffPlatformRole } from '@/lib/reports';

export const getServerAuthContext = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      platformRole: null as string | null,
      isAdmin: false,
      isStaff: false,
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('platform_role')
    .eq('id', user.id)
    .maybeSingle();

  const platformRole = (profile?.platform_role || 'user').trim();
  const isAdmin = isAdminPlatformRole(platformRole);
  const isStaff = isStaffPlatformRole(platformRole);

  return { user, platformRole, isAdmin, isStaff };
});
