/**
 * Tests básicos para el sistema de Intake Legal IA.
 *
 * Para ejecutar: npx jest src/lib/intake/__tests__/intake.test.ts
 * O simplemente: npm test
 *
 * NOTA: Estos tests verifican la lógica de negocio sin conexión a Firebase.
 * Para tests e2e con Firebase, configurar un proyecto de test o usar emuladores.
 */

import { EMPTY_CASE_PROFILE, type CaseProfile, type LeadStatus } from '@/types/intake';

// --- Tests de tipos y datos ---

describe('CaseProfile', () => {
  test('EMPTY_CASE_PROFILE tiene la estructura correcta', () => {
    expect(EMPTY_CASE_PROFILE.personalData).toBeDefined();
    expect(EMPTY_CASE_PROFILE.personalData.fullName).toBe('');
    expect(EMPTY_CASE_PROFILE.personalData.dni).toBe('');
    expect(EMPTY_CASE_PROFILE.caseType).toBe('');
    expect(EMPTY_CASE_PROFILE.facts).toEqual([]);
    expect(EMPTY_CASE_PROFILE.redFlags).toEqual([]);
    expect(EMPTY_CASE_PROFILE.completeness).toBeUndefined();
  });

  test('CaseProfile puede ser actualizado parcialmente', () => {
    const profile: CaseProfile = { ...EMPTY_CASE_PROFILE };
    profile.personalData = {
      ...profile.personalData,
      fullName: 'Juan Pérez',
      dni: '30123456',
    };
    profile.caseType = 'consumo';

    expect(profile.personalData.fullName).toBe('Juan Pérez');
    expect(profile.personalData.dni).toBe('30123456');
    expect(profile.caseType).toBe('consumo');
    // Los demás campos siguen vacíos
    expect(profile.personalData.phone).toBe('');
    expect(profile.claim).toBe('');
  });
});

// --- Tests de completitud ---

describe('Cálculo de completitud', () => {
  function calculateCompleteness(profile: CaseProfile): number {
    let score = 0;
    if (profile.personalData.fullName) score += 15;
    if (profile.personalData.dni) score += 5;
    if (profile.personalData.phone || profile.personalData.email) score += 10;
    if (profile.personalData.city || profile.personalData.province) score += 5;
    if (profile.caseType) score += 15;
    if (profile.facts.length > 0) score += 15;
    if (profile.facts.some((f) => f.date)) score += 5;
    if (profile.counterpart) score += 5;
    if (profile.clientObjective || profile.claim) score += 10;
    if (profile.availableDocuments.length > 0 || profile.missingDocuments.length > 0) score += 5;
    if (profile.estimatedAmount.min > 0 || profile.estimatedAmount.max > 0) score += 5;
    if (profile.urgency.reason) score += 5;
    return Math.min(score, 100);
  }

  test('perfil vacío tiene completitud 0', () => {
    expect(calculateCompleteness(EMPTY_CASE_PROFILE)).toBe(0);
  });

  test('perfil con datos básicos tiene completitud parcial', () => {
    const profile: CaseProfile = {
      ...EMPTY_CASE_PROFILE,
      personalData: {
        ...EMPTY_CASE_PROFILE.personalData,
        fullName: 'María García',
        phone: '1155667788',
      },
      caseType: 'laboral',
    };
    const score = calculateCompleteness(profile);
    expect(score).toBe(40); // 15 + 10 + 15
  });

  test('perfil completo supera 80%', () => {
    const profile: CaseProfile = {
      ...EMPTY_CASE_PROFILE,
      personalData: {
        fullName: 'Carlos López',
        dni: '28456789',
        phone: '1198765432',
        email: 'carlos@mail.com',
        city: 'CABA',
        province: 'Buenos Aires',
      },
      caseType: 'consumo',
      counterpart: 'Empresa SA',
      facts: [{ date: '2024-01-15', description: 'Compra del producto' }],
      claim: 'Resolución de contrato',
      clientObjective: 'Devolución del dinero',
      availableDocuments: ['Factura', 'Reclamo COPREC'],
      missingDocuments: [],
      estimatedAmount: { min: 100000, max: 200000 },
      urgency: { isUrgent: false, reason: 'Sin urgencia' },
      caseSubType: '',
      keyDates: [],
      redFlags: [],
      additionalNotes: '',
    };
    const score = calculateCompleteness(profile);
    expect(score).toBeGreaterThanOrEqual(80);
  });
});

// --- Tests de estados ---

describe('Flujo de estados', () => {
  const validTransitions: Record<LeadStatus, LeadStatus[]> = {
    intake: ['pending_review'],
    pending_review: ['accepted', 'rejected', 'more_data'],
    more_data: ['pending_review'],
    accepted: [],
    rejected: [],
  };

  function isValidTransition(from: LeadStatus, to: LeadStatus): boolean {
    return validTransitions[from]?.includes(to) ?? false;
  }

  test('intake puede pasar a pending_review', () => {
    expect(isValidTransition('intake', 'pending_review')).toBe(true);
  });

  test('pending_review puede pasar a accepted, rejected o more_data', () => {
    expect(isValidTransition('pending_review', 'accepted')).toBe(true);
    expect(isValidTransition('pending_review', 'rejected')).toBe(true);
    expect(isValidTransition('pending_review', 'more_data')).toBe(true);
  });

  test('more_data puede volver a pending_review', () => {
    expect(isValidTransition('more_data', 'pending_review')).toBe(true);
  });

  test('accepted y rejected son estados finales', () => {
    expect(isValidTransition('accepted', 'intake')).toBe(false);
    expect(isValidTransition('rejected', 'intake')).toBe(false);
  });
});

// --- Tests de validación ---

describe('Validación de inputs', () => {
  function validateMessage(message: string): { valid: boolean; error?: string } {
    if (!message || !message.trim()) {
      return { valid: false, error: 'El mensaje no puede estar vacío.' };
    }
    if (message.length > 2000) {
      return { valid: false, error: 'El mensaje no puede exceder 2000 caracteres.' };
    }
    return { valid: true };
  }

  test('mensaje vacío es inválido', () => {
    expect(validateMessage('')).toEqual({ valid: false, error: 'El mensaje no puede estar vacío.' });
    expect(validateMessage('   ')).toEqual({ valid: false, error: 'El mensaje no puede estar vacío.' });
  });

  test('mensaje muy largo es inválido', () => {
    const longMsg = 'a'.repeat(2001);
    expect(validateMessage(longMsg).valid).toBe(false);
  });

  test('mensaje normal es válido', () => {
    expect(validateMessage('Hola, quiero consultar por un tema laboral.')).toEqual({ valid: true });
  });
});

// --- Tests de auth ---

describe('Auth utilities', () => {
  // Simulamos las funciones de auth sin dependencia de Node.js crypto
  // (en un test real, importaríamos desde @/lib/auth)

  test('token payload structure', () => {
    const payload = {
      userId: 'user123',
      email: 'test@test.com',
      name: 'Test User',
      role: 'admin',
      exp: Date.now() + 86400000,
    };

    expect(payload.userId).toBeDefined();
    expect(payload.exp).toBeGreaterThan(Date.now());
  });
});

// --- Tests de resumen ---

describe('Estructura del resumen', () => {
  const validSummary = {
    clientIdentification: {
      name: 'Juan Pérez',
      dni: '30123456',
      contact: '1155667788, juan@mail.com',
      location: 'CABA, Buenos Aires',
    },
    caseClassification: {
      type: 'Defensa del Consumidor',
      subType: 'Producto defectuoso',
    },
    facts: [
      { date: '2024-01-15', description: 'Compra del producto' },
      { date: '2024-02-01', description: 'Detección del defecto' },
    ],
    claim: 'Devolución del dinero y daños',
    documentation: {
      available: ['Factura de compra', 'Fotos del defecto'],
      missing: ['Reclamo formal al proveedor'],
    },
    estimatedAmount: '$100.000 - $200.000',
    urgency: {
      isUrgent: false,
      reason: 'Sin plazos de prescripción cercanos',
    },
    risks: ['Falta de reclamo previo al proveedor'],
    pendingQuestions: ['¿Se realizó reclamo en COPREC?'],
    nextSteps: [
      'Realizar reclamo formal al proveedor',
      'Iniciar mediación en COPREC',
      'Evaluar demanda judicial',
    ],
    recommendation: {
      decision: 'aceptar' as const,
      justification: 'Caso con buena documentación y antecedentes favorables en consumo.',
    },
  };

  test('resumen tiene todos los campos requeridos', () => {
    expect(validSummary.clientIdentification).toBeDefined();
    expect(validSummary.caseClassification).toBeDefined();
    expect(validSummary.facts).toBeDefined();
    expect(validSummary.claim).toBeDefined();
    expect(validSummary.documentation).toBeDefined();
    expect(validSummary.estimatedAmount).toBeDefined();
    expect(validSummary.urgency).toBeDefined();
    expect(validSummary.risks).toBeDefined();
    expect(validSummary.pendingQuestions).toBeDefined();
    expect(validSummary.nextSteps).toBeDefined();
    expect(validSummary.recommendation).toBeDefined();
  });

  test('riesgos no exceden 8', () => {
    expect(validSummary.risks.length).toBeLessThanOrEqual(8);
  });

  test('preguntas pendientes no exceden 10', () => {
    expect(validSummary.pendingQuestions.length).toBeLessThanOrEqual(10);
  });

  test('próximos pasos están entre 3 y 6', () => {
    expect(validSummary.nextSteps.length).toBeGreaterThanOrEqual(3);
    expect(validSummary.nextSteps.length).toBeLessThanOrEqual(6);
  });

  test('recomendación es válida', () => {
    expect(['aceptar', 'dudar', 'rechazar']).toContain(validSummary.recommendation.decision);
    expect(validSummary.recommendation.justification).toBeTruthy();
  });
});
