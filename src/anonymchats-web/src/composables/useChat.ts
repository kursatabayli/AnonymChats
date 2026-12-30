import { ChatClientService } from '../services/chatClientService';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000/';
const hubUrl = new URL('chat', apiBaseUrl).toString();

const chatService = new ChatClientService(hubUrl);

export function useChat(): ChatClientService {
  return chatService;
}
