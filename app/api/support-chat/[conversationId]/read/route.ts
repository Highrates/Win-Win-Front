import { proxySupportChat } from '@/lib/supportChat/supportChatServerAuth';

export async function POST(
  request: Request,
  { params }: { params: { conversationId: string } },
) {
  return proxySupportChat(request, `support-chat/${params.conversationId}/read`, 'POST', '{}');
}
