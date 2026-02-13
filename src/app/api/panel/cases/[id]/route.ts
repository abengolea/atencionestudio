import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getLead, getMessages, getSummary } from '@/lib/intake/firestore-service';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const lead = await getLead(id);
    if (!lead) {
      return NextResponse.json({ error: 'Caso no encontrado.' }, { status: 404 });
    }

    const [messages, summary] = await Promise.all([
      getMessages(id),
      getSummary(id),
    ]);

    return NextResponse.json({
      lead,
      messages,
      summary,
    });
  } catch (error) {
    console.error('Error fetching case detail:', error);
    return NextResponse.json(
      { error: 'Error al obtener el caso.' },
      { status: 500 }
    );
  }
}
