import { proxySupportChat } from '@/lib/supportChat/supportChatServerAuth';

export async function DELETE(
  request: Request,
  { params }: { params: { conversationId: string; messageId: string } },
) {
  return proxySupportChat(
    request,
    `support-chat/${params.conversationId}/messages/${params.messageId}`,
    'DELETE',
  );
}
