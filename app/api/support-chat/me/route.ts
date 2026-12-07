import { proxySupportChat } from '@/lib/supportChat/supportChatServerAuth';

export async function GET(request: Request) {
  return proxySupportChat(request, 'support-chat/me', 'GET');
}

export async function POST(request: Request) {
  const body = await request.text();
  return proxySupportChat(request, 'support-chat/me', 'POST', body);
}
