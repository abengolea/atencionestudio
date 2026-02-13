# Intake IA - Sistema de Atención Automatizada para Estudio Jurídico

Sistema de pre-evaluación automatizada de casos legales para estudios jurídicos en Argentina. Un asistente IA guía al potencial cliente en una conversación para recopilar la información del caso, genera un resumen estructurado para el abogado, y permite al profesional aceptar, rechazar o pedir más datos.

## Funcionalidades

### Chat del Cliente (`/intake`)
- UI tipo WhatsApp con streaming de respuestas
- Consentimiento obligatorio antes de iniciar
- Bot que adapta preguntas según el tipo de caso
- Detección de tipos de asunto: consumo, civil, laboral, familia, penal, etc.
- Recopilación de datos mínimos: nombre, DNI, teléfono, email, ciudad
- Adjunto de archivos (PDF/JPG/PNG, máx 10MB)
- Barra de completitud del caso (0-100%)
- Detección de banderas rojas (prescripción, urgencias, falta de prueba)
- Detección de emergencias con recursos locales (línea 144, 137, 911)

### Motor de Intake
- Perfil de caso estructurado (JSON) actualizado en cada intercambio
- Plan de entrevista dinámico por tipo de asunto
- Cálculo de completitud basado en datos críticos
- Generación automática de resumen cuando completitud > 80%

### Panel del Abogado (`/panel`)
- Login con email/contraseña (JWT)
- Lista de casos por estado: pendiente, más datos, aceptado, rechazado
- Vista detalle: resumen IA + chat completo + archivos adjuntos
- Acciones: ACEPTAR / RECHAZAR / PEDIR MÁS DATOS
- Notas privadas del abogado
- Mensaje personalizable al cliente
- Si pide más datos: define preguntas específicas que el bot usa para continuar

### Resumen para Abogado
- Identificación del cliente
- Clasificación del caso (tipo + sub-tipo)
- Hechos en orden cronológico
- Reclamo / pretensión
- Documentación disponible y faltante
- Monto estimado
- Urgencia (sí/no + motivo)
- Riesgos (máx 8)
- Preguntas pendientes (máx 10)
- Próximos pasos propuestos (3-6)
- Recomendación IA preliminar: Aceptar / Dudar / Rechazar

## Stack Tecnológico

- **Frontend**: Next.js 15 (App Router) + TypeScript + Tailwind CSS
- **UI Components**: Radix UI (Shadcn)
- **Backend**: Next.js API Routes
- **Base de datos**: Firebase Firestore
- **LLM**: OpenAI (default) o Anthropic (configurable)
- **Auth**: JWT con HMAC-SHA256 (cookies HttpOnly)
- **Streaming**: Server-Sent Events (SSE)
- **Storage**: Filesystem local (con placeholder para Firebase Storage/S3)

## Setup Local

### 1. Clonar e instalar

```bash
git clone <repo-url>
cd atencionestudio
npm install
```

### 2. Configurar variables de entorno

```bash
cp .env.example .env.local
```

Editar `.env.local` con:
- `LLM_PROVIDER`: `openai` o `anthropic`
- `OPENAI_API_KEY` o `ANTHROPIC_API_KEY`: tu API key
- `JWT_SECRET`: secreto para tokens (cambiar en producción)
- `SEED_SECRET`: secreto para crear usuario inicial

### 3. Correr en desarrollo

```bash
npm run dev
```

La app corre en `http://localhost:9002`.

### 4. Crear usuario abogado inicial

Con el servidor corriendo, ejecutar:

```bash
# Via script
npx tsx scripts/seed-lawyer.ts abogado@estudio.com admin123 "Dr. Ejemplo"

# O via curl
curl -X POST http://localhost:9002/api/auth/seed \
  -H "Content-Type: application/json" \
  -d '{"secret":"seed-dev-secret","email":"abogado@estudio.com","password":"admin123","name":"Dr. Ejemplo"}'
```

### 5. Correr tests

```bash
npm test
```

## Modelo de Datos (Firestore)

### Colección `intakeLeads`
```typescript
{
  id: string;
  status: 'intake' | 'pending_review' | 'more_data' | 'accepted' | 'rejected';
  caseProfile: {
    personalData: { fullName, dni, phone, email, city, province };
    counterpart: string;
    caseType: 'consumo' | 'civil_comercial' | 'danos' | ... ;
    caseSubType: string;
    facts: [{ date, description }];
    claim: string;
    clientObjective: string;
    estimatedAmount: { min, max };
    keyDates: string[];
    availableDocuments: string[];
    missingDocuments: string[];
    urgency: { isUrgent, reason };
    redFlags: string[];
  };
  completeness: number; // 0-100
  consentGiven: boolean;
  files: [{ name, url, type, size, uploadedAt }];
  lawyerNotes: string;
  lawyerQuestions: string[];
  createdAt: string;
  updatedAt: string;
}
```

### Colección `intakeMessages`
```typescript
{
  id: string;
  leadId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}
```

### Colección `intakeSummaries`
```typescript
{
  id: string;
  leadId: string;
  clientIdentification: { name, dni, contact, location };
  caseClassification: { type, subType };
  facts: [{ date, description }];
  claim: string;
  documentation: { available: [], missing: [] };
  estimatedAmount: string;
  urgency: { isUrgent, reason };
  risks: string[];
  pendingQuestions: string[];
  nextSteps: string[];
  recommendation: { decision: 'aceptar'|'dudar'|'rechazar', justification };
  createdAt: string;
}
```

### Colección `lawyerUsers`
```typescript
{
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: 'admin' | 'lawyer';
  createdAt: string;
}
```

## Cambiar Provider LLM

El sistema usa una capa de abstracción en `src/lib/llm/`:

1. Cambiar `LLM_PROVIDER` en `.env.local` a `openai` o `anthropic`
2. Configurar la API key correspondiente
3. Opcionalmente, cambiar el modelo con `OPENAI_MODEL` o `ANTHROPIC_MODEL`

Para agregar un nuevo proveedor:
1. Crear `src/lib/llm/nuevo-provider.ts` implementando la interface `LLMProvider`
2. Agregar el case en `src/lib/llm/index.ts`
3. Agregar las variables de entorno necesarias

## Producción

```bash
npm run build
npm start
```

### Checklist de producción:
- [ ] Cambiar `JWT_SECRET` a un secreto fuerte
- [ ] Configurar API key del LLM
- [ ] Deshabilitar o proteger el endpoint `/api/auth/seed`
- [ ] Configurar Firebase Storage o S3 para archivos (reemplazar storage local)
- [ ] Configurar HTTPS
- [ ] Revisar reglas de seguridad de Firestore
- [ ] Usar Redis para rate limiting en lugar de memoria

## Estructura del Proyecto

```
src/
├── app/
│   ├── intake/              # Chat público del cliente
│   │   ├── page.tsx         # Consentimiento + inicio
│   │   └── [leadId]/page.tsx # Chat activo
│   ├── panel/               # Panel del abogado
│   │   ├── login/page.tsx   # Login
│   │   ├── casos/page.tsx   # Lista de casos
│   │   └── casos/[id]/page.tsx # Detalle + acciones
│   └── api/
│       ├── intake/          # APIs de intake
│       │   ├── start/       # Crear nuevo lead
│       │   ├── chat/        # Chat con streaming (SSE)
│       │   └── upload/      # Subir archivos
│       ├── auth/            # Autenticación
│       │   ├── login/       # Login
│       │   ├── logout/      # Logout
│       │   └── seed/        # Crear usuario inicial
│       └── panel/           # APIs del panel
│           └── cases/       # CRUD de casos + acciones
├── components/
│   └── intake/              # Componentes de intake
│       ├── IntakeChat.tsx   # Chat principal
│       ├── ChatMessage.tsx  # Burbuja de mensaje
│       ├── ConsentForm.tsx  # Formulario de consentimiento
│       └── FileUpload.tsx   # Upload de archivos
├── lib/
│   ├── llm/                 # Abstracción de LLM
│   │   ├── types.ts         # Interface del provider
│   │   ├── openai.ts        # Implementación OpenAI
│   │   ├── anthropic.ts     # Implementación Anthropic
│   │   └── index.ts         # Factory
│   ├── intake/              # Lógica de intake
│   │   ├── system-prompt.ts # Prompts del sistema
│   │   └── firestore-service.ts # Operaciones Firestore
│   ├── auth.ts              # Autenticación JWT
│   └── rate-limit.ts        # Rate limiting
└── types/
    └── intake.ts            # Tipos TypeScript
```

## Integraciones Pendientes (Placeholders)

- **Agenda**: Integrar con Calendly/Google Calendar para citas
- **WhatsApp**: Conectar el bot con WhatsApp Business API
- **Notificaciones**: Email/SMS al abogado cuando hay caso nuevo
- **Storage**: Migrar uploads a Firebase Storage o S3
- **Analytics**: Dashboard de métricas de conversión de leads
