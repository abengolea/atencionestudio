import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  getLead,
  updateLead,
  updateLeadStatus,
  addMessage,
} from '@/lib/intake/firestore-service';
import type { LeadStatus } from '@/types/intake';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const { action, notes, questions, customMessage } = await request.json();

    if (!action || !['accept', 'reject', 'more_data'].includes(action)) {
      return NextResponse.json(
        { error: 'Acción inválida. Use: accept, reject, more_data.' },
        { status: 400 }
      );
    }

    const lead = await getLead(id);
    if (!lead) {
      return NextResponse.json({ error: 'Caso no encontrado.' }, { status: 404 });
    }

    let newStatus: LeadStatus;
    let clientMessage: string;

    switch (action) {
      case 'accept': {
        newStatus = 'accepted';
        clientMessage =
          customMessage ||
          `¡Buenas noticias! Nuestro equipo legal ha revisado su caso y estamos interesados en representarlo.

Próximos pasos:
1. Le enviaremos un email con la documentación necesaria para formalizar la relación profesional.
2. Coordinaremos una reunión (presencial o virtual) para revisar los detalles del caso.
3. Le solicitaremos la documentación original mencionada durante la entrevista.

Si tiene alguna consulta inmediata, puede contactarnos por los canales habituales del estudio.

¡Bienvenido/a!`;
        break;
      }
      case 'reject': {
        newStatus = 'rejected';
        clientMessage =
          customMessage ||
          `Agradecemos su confianza al consultarnos. Tras evaluar la información proporcionada, lamentamos informarle que en este momento nuestro estudio no está en condiciones de tomar su caso.

Esto no significa que su reclamo carezca de mérito. Le sugerimos:
- Consultar con otro profesional del derecho especializado en la materia.
- Acercarse al Centro de Acceso a la Justicia (CAJ) más cercano (gratuito).
- Consultar en el Colegio de Abogados de su jurisdicción para obtener orientación.
- Si su situación es urgente, puede contactar a la Defensoría del Pueblo.

Le deseamos la mejor resolución para su situación.`;
        break;
      }
      case 'more_data': {
        newStatus = 'more_data';
        if (!questions || !Array.isArray(questions) || questions.length === 0) {
          return NextResponse.json(
            { error: 'Debe proporcionar al menos una pregunta para solicitar más datos.' },
            { status: 400 }
          );
        }
        clientMessage =
          customMessage ||
          'Nuestro equipo legal revisó su caso y necesita algunos datos adicionales. Un asistente le hará las preguntas correspondientes.';
        break;
      }
      default:
        return NextResponse.json({ error: 'Acción no reconocida.' }, { status: 400 });
    }

    // Actualizar lead
    await updateLeadStatus(id, newStatus);

    // Guardar notas del abogado (si las hay)
    if (notes) {
      await updateLead(id, { lawyerNotes: notes });
    }

    // Guardar preguntas del abogado (si es more_data)
    if (action === 'more_data' && questions) {
      await updateLead(id, { lawyerQuestions: questions });
    }

    // Enviar mensaje al cliente
    await addMessage(id, 'system', `[ACCIÓN DEL ABOGADO: ${action.toUpperCase()}]`);
    await addMessage(id, 'assistant', clientMessage);

    return NextResponse.json({
      success: true,
      status: newStatus,
      message: `Caso ${action === 'accept' ? 'aceptado' : action === 'reject' ? 'rechazado' : 'se solicitaron más datos'} correctamente.`,
    });
  } catch (error) {
    console.error('Error en acción del panel:', error);
    return NextResponse.json(
      { error: 'Error al procesar la acción.' },
      { status: 500 }
    );
  }
}
