// Interface abstracta para proveedores LLM

export type LLMRole = 'system' | 'user' | 'assistant';

export type LLMMessage = {
  role: LLMRole;
  content: string;
};

export type LLMStreamCallback = (chunk: string) => void;

export interface LLMProvider {
  /**
   * Genera una respuesta completa (sin streaming).
   */
  generate(messages: LLMMessage[], options?: LLMOptions): Promise<string>;

  /**
   * Genera una respuesta con streaming via callback.
   * Retorna la respuesta completa al finalizar.
   */
  stream(
    messages: LLMMessage[],
    onChunk: LLMStreamCallback,
    options?: LLMOptions
  ): Promise<string>;

  /**
   * Genera una respuesta en formato JSON estructurado.
   */
  generateJSON<T>(messages: LLMMessage[], options?: LLMOptions): Promise<T>;
}

export type LLMOptions = {
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
};

export type LLMProviderName = 'openai' | 'anthropic';
