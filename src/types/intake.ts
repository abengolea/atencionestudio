// Tipos para el sistema de Intake IA

export type LeadStatus = 'intake' | 'pending_review' | 'more_data' | 'accepted' | 'rejected';

export type CaseType =
  | 'consumo'
  | 'civil_comercial'
  | 'danos'
  | 'planes_ahorro'
  | 'bancario_phishing'
  | 'familia'
  | 'laboral'
  | 'penal'
  | 'administrativo'
  | 'otro';

export type Urgency = {
  isUrgent: boolean;
  reason: string;
};

export type FactEntry = {
  date: string;
  description: string;
};

export type FileAttachment = {
  name: string;
  url: string;
  type: string;
  size: number;
  uploadedAt: string;
};

export type CaseProfile = {
  personalData: {
    fullName: string;
    dni: string;
    phone: string;
    email: string;
    city: string;
    province: string;
  };
  counterpart: string;
  caseType: CaseType | '';
  caseSubType: string;
  facts: FactEntry[];
  claim: string;
  clientObjective: string;
  estimatedAmount: {
    min: number;
    max: number;
  };
  keyDates: string[];
  availableDocuments: string[];
  missingDocuments: string[];
  urgency: Urgency;
  redFlags: string[];
  additionalNotes: string;
};

export type IntakeLead = {
  id: string;
  status: LeadStatus;
  caseProfile: CaseProfile;
  completeness: number;
  consentGiven: boolean;
  consentTimestamp: string | null;
  files: FileAttachment[];
  lawyerNotes: string;
  lawyerQuestions: string[];
  createdAt: string;
  updatedAt: string;
};

export type IntakeMessage = {
  id: string;
  leadId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
};

export type IARecommendation = 'aceptar' | 'dudar' | 'rechazar';

export type IntakeSummary = {
  id: string;
  leadId: string;
  clientIdentification: {
    name: string;
    dni: string;
    contact: string;
    location: string;
  };
  caseClassification: {
    type: string;
    subType: string;
  };
  facts: FactEntry[];
  claim: string;
  documentation: {
    available: string[];
    missing: string[];
  };
  estimatedAmount: string;
  urgency: {
    isUrgent: boolean;
    reason: string;
  };
  risks: string[];
  pendingQuestions: string[];
  nextSteps: string[];
  recommendation: {
    decision: IARecommendation;
    justification: string;
  };
  createdAt: string;
};

// Tipo para la respuesta del LLM en el chat
export type ChatLLMResponse = {
  message: string;
  profileUpdates: Partial<CaseProfile> | null;
  completeness: number;
  shouldGenerateSummary: boolean;
};

// Tipo para la acción del abogado
export type LawyerAction = {
  action: 'accept' | 'reject' | 'more_data';
  notes: string;
  questions?: string[];
  customMessage?: string;
};

// Provider LLM
export type LLMProvider = 'openai' | 'anthropic';

export type LLMMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type LLMStreamChunk = {
  content: string;
  done: boolean;
};

export const EMPTY_CASE_PROFILE: CaseProfile = {
  personalData: {
    fullName: '',
    dni: '',
    phone: '',
    email: '',
    city: '',
    province: '',
  },
  counterpart: '',
  caseType: '',
  caseSubType: '',
  facts: [],
  claim: '',
  clientObjective: '',
  estimatedAmount: { min: 0, max: 0 },
  keyDates: [],
  availableDocuments: [],
  missingDocuments: [],
  urgency: { isUrgent: false, reason: '' },
  redFlags: [],
  additionalNotes: '',
};

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  consumo: 'Defensa del Consumidor',
  civil_comercial: 'Civil / Comercial',
  danos: 'Daños y Perjuicios',
  planes_ahorro: 'Planes de Ahorro',
  bancario_phishing: 'Bancario / Phishing',
  familia: 'Derecho de Familia',
  laboral: 'Derecho Laboral',
  penal: 'Derecho Penal',
  administrativo: 'Derecho Administrativo',
  otro: 'Otro',
};
