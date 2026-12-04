import { proxyUserBearerFromRequest } from '@/lib/userBackendJsonProxy';
import { revalidateDesignerPublicPages } from '@/lib/revalidateDesignerPublic';

export async function PATCH(request: Request) {
  const out = await proxyUserBearerFromRequest(request, 'users/me/designer-site-visibility', 'PATCH');
  if (out.ok) {
    try {
      const data = (await out.clone().json()) as { designerSlug?: string | null };
      revalidateDesignerPublicPages(data.designerSlug);
    } catch {
      revalidateDesignerPublicPages(null);
    }
  }
  return out;
}
