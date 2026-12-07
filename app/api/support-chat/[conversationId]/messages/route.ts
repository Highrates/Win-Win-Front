import { proxySupportChat } from '@/lib/supportChat/supportChatServerAuth';

export async function GET(
  request: Request,
  { params }: { params: { conversationId: string } },
) {
  const u = new URL(request.url);
  const qs = u.searchParams.toString();
  const suffix = qs ? `?${qs}` : '';
  return proxySupportChat(
    request,
    `support-chat/${params.conversationId}/messages${suffix}`,
    'GET',
  );
}

export async function POST(
  request: Request,
  { params }: { params: { conversationId: string } },
) {
  const body = await request.text();
  return proxySupportChat(
    request,
    `support-chat/${params.conversationId}/messages`,
    'POST',
    body,
  );
}
