import { NextRequest, NextResponse } from 'next/server';
import { getLawyerByEmail } from '@/lib/intake/firestore-service';
import { verifyPassword, createToken, setSessionCookie } from '@/lib/auth';
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  // Rate limiting estricto para login
  const rlKey = getRateLimitKey(request, 'auth-login');
  const rl = checkRateLimit(rlKey, RATE_LIMITS.login);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Demasiados intentos de login. Esperá 5 minutos.' },
      { status: 429 }
    );
  }

  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email y contraseña son requeridos.' },
        { status: 400 }
      );
    }

    // Buscar usuario
    const user = await getLawyerByEmail(email);
    if (!user) {
      // Respuesta genérica para no revelar si el email existe
      return NextResponse.json(
        { error: 'Credenciales inválidas.' },
        { status: 401 }
      );
    }

    // Verificar contraseña
    const valid = verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'Credenciales inválidas.' },
        { status: 401 }
      );
    }

    // Crear token y setear cookie
    const token = createToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await setSessionCookie(token);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Error en login:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor.' },
      { status: 500 }
    );
  }
}
