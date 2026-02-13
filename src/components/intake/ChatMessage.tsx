'use client';

import { cn } from '@/lib/utils';
import { User, Bot } from 'lucide-react';

type ChatMessageProps = {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
  isStreaming?: boolean;
};

export function ChatMessage({ role, content, timestamp, isStreaming }: ChatMessageProps) {
  if (role === 'system') return null;

  const isUser = role === 'user';

  return (
    <div
      className={cn(
        'flex gap-3 max-w-[85%] mb-4',
        isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'
      )}
    >
      <div
        className={cn(
          'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
          isUser ? 'bg-primary text-primary-foreground' : 'bg-muted'
        )}
      >
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>
      <div
        className={cn(
          'rounded-2xl px-4 py-3 text-sm leading-relaxed',
          isUser
            ? 'bg-primary text-primary-foreground rounded-tr-md'
            : 'bg-card border rounded-tl-md shadow-sm'
        )}
      >
        <div className="whitespace-pre-wrap break-words">{content}</div>
        {isStreaming && (
          <span className="inline-block w-2 h-4 bg-current opacity-75 animate-pulse ml-0.5" />
        )}
        {timestamp && (
          <div
            className={cn(
              'text-[10px] mt-1 opacity-60',
              isUser ? 'text-right' : 'text-left'
            )}
          >
            {new Date(timestamp).toLocaleTimeString('es-AR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        )}
      </div>
    </div>
  );
}
