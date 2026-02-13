import { NextRequest } from 'next/server';
import { getLLMProvider } from '@/lib/llm';
import type { LLMMessage } from '@/lib/llm';
import {
  getLead,
  getMessages,
  addMessage,
  updateLeadProfile,
  updateLeadStatus,
  formatMessagesForLLM,
  saveSummary,
} from '@/lib/intake/firestore-service';
import {
  buildIntakeSystemPrompt,
  buildProfileExtractionPrompt,
  buildSummaryPrompt,
  buildMoreDataPrompt,
} from '@/lib/intake/system-prompt';
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  // Rate limiting
  const rlKey = getRateLimitKey(request, 'intake-chat');
  const rl = checkRateLimit(rlKey, RATE_LIMITS.chat);
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({ error: 'Demasiados mensajes. Esperá un momento.' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const { leadId, message } = await request.json();

    if (!leadId || !message?.trim()) {
      return new Response(
        JSON.stringify({ error: 'leadId y message son requeridos.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validar input (max 2000 caracteres)
    if (message.length > 2000) {
      return new Response(
        JSON.stringify({ error: 'El mensaje no puede exceder 2000 caracteres.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Obtener lead
    const lead = await getLead(leadId);
    if (!lead) {
      return new Response(
        JSON.stringify({ error: 'Caso no encontrado.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (lead.status !== 'intake' && lead.status !== 'more_data') {
      return new Response(
        JSON.stringify({ error: 'Este caso ya no acepta mensajes.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Guardar mensaje del usuario
    await addMessage(leadId, 'user', message.trim());

    // Obtener historial
    const messages = await getMessages(leadId);
    const conversationHistory = formatMessagesForLLM(messages);

    // Construir prompt del sistema
    let systemPrompt = buildIntakeSystemPrompt(lead.caseProfile, lead.completeness);

    // Si el abogado pidió más datos, agregar instrucciones adicionales
    if (lead.status === 'more_data' && lead.lawyerQuestions.length > 0) {
      systemPrompt += '\n\n' + buildMoreDataPrompt(lead.lawyerQuestions, lead.caseProfile);
    }

    // Construir mensajes para el LLM
    const llmMessages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
    ];

    // Agregar historial de conversación como mensajes alternados
    for (const msg of messages) {
      if (msg.role === 'system') continue;
      llmMessages.push({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      });
    }

    // Streaming response usando SSE
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const llm = getLLMProvider();

          // Stream la respuesta del chat
          const fullResponse = await llm.stream(
            llmMessages,
            (chunk) => {
              const data = `data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`;
              controller.enqueue(encoder.encode(data));
            },
            { temperature: 0.7, maxTokens: 1024 }
          );

          // Guardar respuesta completa
          await addMessage(leadId, 'assistant', fullResponse);

          // Extracción de perfil en background (no bloquea el stream)
          const updatedMessages = await getMessages(leadId);
          const fullHistory = formatMessagesForLLM(updatedMessages);

          try {
            const extractionResult = await llm.generateJSON<{
              updatedProfile: typeof lead.caseProfile;
              completeness: number;
              shouldGenerateSummary: boolean;
            }>(
              [
                {
                  role: 'system',
                  content: 'Sos un extractor de datos legales. Respondé solo con JSON válido.',
                },
                {
                  role: 'user',
                  content: buildProfileExtractionPrompt(fullHistory, lead.caseProfile),
                },
              ],
              { temperature: 0.2, maxTokens: 2048 }
            );

            // Actualizar perfil
            await updateLeadProfile(
              leadId,
              extractionResult.updatedProfile,
              extractionResult.completeness
            );

            // Enviar update de completitud
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'profile_update',
                  completeness: extractionResult.completeness,
                  shouldGenerateSummary: extractionResult.shouldGenerateSummary,
                })}\n\n`
              )
            );

            // Si debe generar resumen
            if (extractionResult.shouldGenerateSummary) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ type: 'status', message: 'Generando resumen...' })}\n\n`
                )
              );

              const summary = await llm.generateJSON<{
                clientIdentification: { name: string; dni: string; contact: string; location: string };
                caseClassification: { type: string; subType: string };
                facts: Array<{ date: string; description: string }>;
                claim: string;
                documentation: { available: string[]; missing: string[] };
                estimatedAmount: string;
                urgency: { isUrgent: boolean; reason: string };
                risks: string[];
                pendingQuestions: string[];
                nextSteps: string[];
                recommendation: { decision: 'aceptar' | 'dudar' | 'rechazar'; justification: string };
              }>(
                [
                  {
                    role: 'system',
                    content: 'Sos un analista legal argentino. Generá resúmenes estructurados precisos. Respondé solo con JSON válido.',
                  },
                  {
                    role: 'user',
                    content: buildSummaryPrompt(fullHistory, extractionResult.updatedProfile),
                  },
                ],
                { temperature: 0.3, maxTokens: 3000 }
              );

              await saveSummary(leadId, summary);
              await updateLeadStatus(leadId, 'pending_review');

              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: 'summary_generated',
                    message: 'El resumen fue generado y enviado al equipo legal para revisión.',
                  })}\n\n`
                )
              );
            }
          } catch (extractError) {
            // La extracción falló pero el chat sigue funcionando
            console.error('Error en extracción de perfil:', extractError);
          }

          // Señal de fin
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
          );
          controller.close();
        } catch (error) {
          console.error('Error en streaming:', error);
          const errorMsg = `data: ${JSON.stringify({
            type: 'error',
            message: 'Error al procesar tu mensaje. Por favor intentá de nuevo.',
          })}\n\n`;
          controller.enqueue(encoder.encode(errorMsg));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Error en chat endpoint:', error);
    return new Response(
      JSON.stringify({ error: 'Error interno del servidor.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
