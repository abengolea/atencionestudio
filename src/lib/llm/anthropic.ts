import type { LLMProvider, LLMMessage, LLMStreamCallback, LLMOptions } from './types';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';

export class AnthropicProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.ANTHROPIC_API_KEY || '';
    this.model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
    if (!this.apiKey) {
      console.warn('ANTHROPIC_API_KEY no configurada. Las llamadas al LLM fallarán.');
    }
  }

  private formatMessages(messages: LLMMessage[]): {
    system: string;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  } {
    let system = '';
    const formatted: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        system += (system ? '\n\n' : '') + msg.content;
      } else {
        formatted.push({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        });
      }
    }

    return { system, messages: formatted };
  }

  async generate(messages: LLMMessage[], options?: LLMOptions): Promise<string> {
    const { system, messages: formatted } = this.formatMessages(messages);

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        system: system || undefined,
        messages: formatted,
        max_tokens: options?.maxTokens ?? 2048,
        temperature: options?.temperature ?? 0.7,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error ${response.status}: ${error}`);
    }

    const data = await response.json();
    return data.content?.[0]?.text || '';
  }

  async stream(
    messages: LLMMessage[],
    onChunk: LLMStreamCallback,
    options?: LLMOptions
  ): Promise<string> {
    const { system, messages: formatted } = this.formatMessages(messages);

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        system: system || undefined,
        messages: formatted,
        max_tokens: options?.maxTokens ?? 2048,
        temperature: options?.temperature ?? 0.7,
        stream: true,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error ${response.status}: ${error}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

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
        const data = trimmed.slice(6);

        try {
          const parsed = JSON.parse(data);
          if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
            fullContent += parsed.delta.text;
            onChunk(parsed.delta.text);
          }
        } catch {
          // Skip malformed chunks
        }
      }
    }

    return fullContent;
  }

  async generateJSON<T>(messages: LLMMessage[], options?: LLMOptions): Promise<T> {
    // Anthropic no tiene json_mode nativo, instruimos en el prompt
    const jsonMessages = [...messages];
    const lastMsg = jsonMessages[jsonMessages.length - 1];
    if (lastMsg && lastMsg.role === 'user') {
      lastMsg.content += '\n\nIMPORTANTE: Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional ni markdown.';
    }

    const result = await this.generate(jsonMessages, options);

    try {
      return JSON.parse(result) as T;
    } catch {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as T;
      }
      throw new Error('La respuesta del LLM no es JSON válido');
    }
  }
}
