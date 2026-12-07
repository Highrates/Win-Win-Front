import { proxySupportChat } from '@/lib/supportChat/supportChatServerAuth';

export async function POST(
  request: Request,
  { params }: { params: { conversationId: string } },
) {
  const contentType = request.headers.get('content-type');
  const body = await request.arrayBuffer();
  return proxySupportChat(
    request,
    `support-chat/${params.conversationId}/upload`,
    'POST',
    body,
    contentType,
  );
}
