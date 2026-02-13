import { NextRequest, NextResponse } from 'next/server';
import { createLead, addMessage } from '@/lib/intake/firestore-service';
import { EMPTY_CASE_PROFILE } from '@/types/intake';
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  // Rate limiting
  const rlKey = getRateLimitKey(request, 'intake-start');
  const rl = checkRateLimit(rlKey, RATE_LIMITS.startIntake);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Esperá un momento.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

  try {
    const body = await request.json();
    const { consentGiven } = body;

    if (!consentGiven) {
      return NextResponse.json(
        { error: 'Debe aceptar el consentimiento para continuar.' },
        { status: 400 }
      );
    }

    // Crear lead con perfil vacío
    const leadId = await createLead({ ...EMPTY_CASE_PROFILE }, true);

    // Agregar mensaje de sistema
    await addMessage(
      leadId,
      'system',
      'Inicio de intake. Consentimiento otorgado.'
    );

    return NextResponse.json({ leadId }, { status: 201 });
  } catch (error) {
    console.error('Error creating lead:', error);
    return NextResponse.json(
      { error: 'Error interno al crear el caso.' },
      { status: 500 }
    );
  }
}
