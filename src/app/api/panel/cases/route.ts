import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getLeadsByStatus } from '@/lib/intake/firestore-service';
import type { LeadStatus } from '@/types/intake';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  // Verificar autenticación
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as LeadStatus | null;

    const leads = await getLeadsByStatus(status || undefined);

    return NextResponse.json({ leads });
  } catch (error) {
    console.error('Error fetching cases:', error);
    return NextResponse.json(
      { error: 'Error al obtener los casos.' },
      { status: 500 }
    );
  }
}
