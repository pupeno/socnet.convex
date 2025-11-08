import { handleAuth } from '@workos-inc/authkit-nextjs';
import { fetchAction } from 'convex/nextjs';
import { api } from '@/convex/_generated/api';

export const GET = handleAuth({
  onSuccess: async (data) => {
    await fetchAction(api.workos.syncWorkos, {}, {
      token: data.accessToken,
    });
  },
});
