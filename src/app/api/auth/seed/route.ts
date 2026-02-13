import { NextRequest, NextResponse } from 'next/server';
import { getLawyerByEmail, createLawyerUser } from '@/lib/intake/firestore-service';
import { hashPassword } from '@/lib/auth';

export const runtime = 'nodejs';

/**
 * Endpoint para crear el usuario abogado inicial (seed).
 * Solo funciona si no existe ningún usuario con ese email.
 * En producción, deshabilitar o proteger con secret.
 */
export async function POST(request: NextRequest) {
  try {
    // Verificar seed secret
    const { secret, email, password, name } = await request.json();

    const seedSecret = process.env.SEED_SECRET || 'seed-dev-secret';
    if (secret !== seedSecret) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'email, password y name son requeridos.' },
        { status: 400 }
      );
    }

    // Verificar si ya existe
    const existing = await getLawyerByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'Ya existe un usuario con ese email.' },
        { status: 409 }
      );
    }

    // Crear usuario
    const passwordHash = hashPassword(password);
    const userId = await createLawyerUser(email, passwordHash, name, 'admin');

    return NextResponse.json({
      success: true,
      userId,
      message: 'Usuario abogado creado correctamente.',
    });
  } catch (error) {
    console.error('Error en seed:', error);
    return NextResponse.json(
      { error: 'Error al crear el usuario.' },
      { status: 500 }
    );
  }
}
