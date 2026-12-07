import { ensureSupportVisitorSessionResponse } from '@/lib/supportChat/supportChatServerAuth';

export async function GET(request: Request) {
  try {
    return await ensureSupportVisitorSessionResponse(request);
  } catch (e) {
    console.error('[support-chat/session]', e);
    return Response.json({ message: 'Не удалось создать сессию чата' }, { status: 502 });
  }
}
