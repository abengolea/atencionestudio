import { NextRequest, NextResponse } from 'next/server';
import { getLead, addFileToLead } from '@/lib/intake/firestore-service';
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from '@/lib/rate-limit';
import path from 'path';
import fs from 'fs/promises';

export const runtime = 'nodejs';

const ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

export async function POST(request: NextRequest) {
  // Rate limiting
  const rlKey = getRateLimitKey(request, 'intake-upload');
  const rl = checkRateLimit(rlKey, RATE_LIMITS.upload);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Demasiados archivos subidos. Esperá un momento.' },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const leadId = formData.get('leadId') as string;
    const file = formData.get('file') as File | null;

    if (!leadId || !file) {
      return NextResponse.json(
        { error: 'leadId y file son requeridos.' },
        { status: 400 }
      );
    }

    // Verificar que el lead existe
    const lead = await getLead(leadId);
    if (!lead) {
      return NextResponse.json({ error: 'Caso no encontrado.' }, { status: 404 });
    }

    if (lead.status !== 'intake' && lead.status !== 'more_data') {
      return NextResponse.json(
        { error: 'Este caso ya no acepta archivos.' },
        { status: 400 }
      );
    }

    // Verificar tipo de archivo
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Tipo de archivo no permitido. Solo PDF, JPG y PNG.' },
        { status: 400 }
      );
    }

    // Verificar tamaño
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'El archivo no puede superar los 10MB.' },
        { status: 400 }
      );
    }

    // Límite de archivos por lead
    if (lead.files.length >= 10) {
      return NextResponse.json(
        { error: 'Máximo 10 archivos por caso.' },
        { status: 400 }
      );
    }

    // Crear directorio de uploads si no existe
    await fs.mkdir(UPLOAD_DIR, { recursive: true });

    // Generar nombre único
    const ext = path.extname(file.name);
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_').slice(0, 50);
    const uniqueName = `${leadId}_${Date.now()}_${safeName}`;
    const filePath = path.join(UPLOAD_DIR, uniqueName);

    // Guardar archivo
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);

    // URL relativa para acceso
    // NOTA: En producción, usar Firebase Storage o S3 para almacenamiento seguro
    const fileUrl = `/uploads/${uniqueName}`;

    // Registrar en Firestore
    await addFileToLead(leadId, {
      name: file.name,
      url: fileUrl,
      type: file.type,
      size: file.size,
    });

    return NextResponse.json({
      success: true,
      file: {
        name: file.name,
        url: fileUrl,
        type: file.type,
        size: file.size,
      },
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json(
      { error: 'Error al subir el archivo.' },
      { status: 500 }
    );
  }
}
