'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { ChatMessage } from './ChatMessage';
import { FileUpload } from './FileUpload';
import { Send, Loader2, CheckCircle, AlertCircle, Scale } from 'lucide-react';

type Message = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
};

type IntakeChatProps = {
  leadId: string;
  initialMessages?: Message[];
  initialCompleteness?: number;
  initialStatus?: string;
};

export function IntakeChat({
  leadId,
  initialMessages = [],
  initialCompleteness = 0,
  initialStatus = 'intake',
}: IntakeChatProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [completeness, setCompleteness] = useState(initialCompleteness);
  const [status, setStatus] = useState(initialStatus);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent, scrollToBottom]);

  // Enviar primer mensaje automático al montar
  useEffect(() => {
    if (messages.length === 0 && status === 'intake') {
      sendMessage('Hola, quiero hacer una consulta.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendMessage = async (messageText?: string) => {
    const text = (messageText || input).trim();
    if (!text || isLoading) return;

    setInput('');
    setIsLoading(true);
    setIsStreaming(true);
    setStreamingContent('');

    // Agregar mensaje del usuario
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await fetch('/api/intake/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId, message: text }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Error del servidor');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No se pudo leer la respuesta');

      const decoder = new TextDecoder();
      let fullContent = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;

          try {
            const data = JSON.parse(trimmed.slice(6));

            switch (data.type) {
              case 'chunk':
                fullContent += data.content;
                setStreamingContent(fullContent);
                break;

              case 'profile_update':
                setCompleteness(data.completeness);
                break;

              case 'summary_generated':
                setStatusMessage(data.message);
                setStatus('pending_review');
                break;

              case 'error':
                throw new Error(data.message);

              case 'done':
                break;
            }
          } catch (parseError) {
            // Skip malformed SSE events
          }
        }
      }

      // Agregar mensaje del asistente
      if (fullContent) {
        const assistantMsg: Message = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: fullContent,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (error) {
      const errorMsg: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Disculpe, ocurrió un error. Por favor intente de nuevo.',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      setStreamingContent('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleUploadComplete = (file: { name: string }) => {
    const systemMsg: Message = {
      id: `upload-${Date.now()}`,
      role: 'assistant',
      content: `Archivo "${file.name}" recibido correctamente. Lo tendremos en cuenta para la evaluación.`,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, systemMsg]);
  };

  const isChatDisabled = status === 'pending_review' || status === 'accepted' || status === 'rejected';

  return (
    <div className="flex flex-col h-[calc(100vh-2rem)] max-h-[800px] bg-background rounded-xl border shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-card border-b px-4 py-3 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
          <Scale className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1">
          <h2 className="font-headline font-semibold text-sm">Asistente Legal IA</h2>
          <p className="text-xs text-muted-foreground">Pre-evaluación de caso</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground">Completitud</p>
            <p className="text-xs font-semibold">{completeness}%</p>
          </div>
          <Progress value={completeness} className="w-20 h-2" />
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {messages
          .filter((m) => m.role !== 'system')
          .map((msg) => (
            <ChatMessage
              key={msg.id}
              role={msg.role}
              content={msg.content}
              timestamp={msg.timestamp}
            />
          ))}

        {isStreaming && streamingContent && (
          <ChatMessage role="assistant" content={streamingContent} isStreaming />
        )}

        {isLoading && !streamingContent && (
          <div className="flex gap-3 max-w-[85%] mr-auto mb-4">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="rounded-2xl rounded-tl-md bg-card border px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:0ms]" />
                <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:150ms]" />
                <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        {/* Status messages */}
        {statusMessage && (
          <div className="flex justify-center my-4">
            <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 flex items-center gap-2 text-sm text-green-800">
              <CheckCircle className="w-4 h-4" />
              {statusMessage}
            </div>
          </div>
        )}

        {isChatDisabled && status === 'pending_review' && (
          <div className="flex justify-center my-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-800 text-center max-w-md">
              <p className="font-medium">Su caso está siendo revisado</p>
              <p className="mt-1 text-xs">
                Un abogado revisará la información y le contactaremos pronto con
                una respuesta.
              </p>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Disclaimer */}
      <div className="px-4 py-1">
        <p className="text-[10px] text-muted-foreground text-center">
          Esta conversación es una pre-evaluación automatizada. No constituye
          asesoramiento legal. Sujeto a revisión profesional.
        </p>
      </div>

      {/* Input */}
      <div className="border-t bg-card p-3">
        {isChatDisabled ? (
          <div className="text-center text-sm text-muted-foreground py-2">
            {status === 'accepted' && 'Su caso fue aceptado. Le contactaremos pronto.'}
            {status === 'rejected' && 'La consulta ha sido cerrada. Gracias por contactarnos.'}
            {status === 'pending_review' && 'Esperando revisión del equipo legal...'}
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <FileUpload
              leadId={leadId}
              onUploadComplete={handleUploadComplete}
              disabled={isLoading}
            />
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escriba su mensaje..."
              disabled={isLoading}
              className="min-h-[44px] max-h-[120px] resize-none flex-1"
              rows={1}
            />
            <Button
              onClick={() => sendMessage()}
              disabled={!input.trim() || isLoading}
              size="icon"
              className="h-11 w-11 flex-shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
