import { apiRequest } from './api.ts';
import type { ChatMessage } from '../types/index.ts';

export const chatbotService = {
  sendMessage: (message: string) =>
    apiRequest<ChatMessage>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  getHistory: () => apiRequest<ChatMessage[]>('/api/chat/history'),

  clearHistory: () =>
    apiRequest<{ ok: boolean }>('/api/chat/history', {
      method: 'DELETE',
    }),
};
