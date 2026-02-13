import type { LLMProvider, LLMProviderName } from './types';
import { OpenAIProvider } from './openai';
import { AnthropicProvider } from './anthropic';

let providerInstance: LLMProvider | null = null;

/**
 * Obtiene la instancia del proveedor LLM configurado.
 * Se configura via la variable de entorno LLM_PROVIDER ('openai' | 'anthropic').
 * Default: 'openai'.
 *
 * Para cambiar de proveedor, modificar LLM_PROVIDER en .env y
 * configurar la API key correspondiente (OPENAI_API_KEY o ANTHROPIC_API_KEY).
 */
export function getLLMProvider(): LLMProvider {
  if (providerInstance) return providerInstance;

  const providerName = (process.env.LLM_PROVIDER || 'openai') as LLMProviderName;

  switch (providerName) {
    case 'anthropic':
      providerInstance = new AnthropicProvider();
      break;
    case 'openai':
    default:
      providerInstance = new OpenAIProvider();
      break;
  }

  return providerInstance;
}

/**
 * Resetea la instancia del proveedor (útil para tests).
 */
export function resetLLMProvider(): void {
  providerInstance = null;
}

export type { LLMProvider, LLMMessage, LLMOptions, LLMStreamCallback, LLMProviderName } from './types';
