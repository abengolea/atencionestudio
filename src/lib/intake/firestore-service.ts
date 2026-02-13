import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type {
  IntakeLead,
  IntakeMessage,
  IntakeSummary,
  CaseProfile,
  LeadStatus,
  EMPTY_CASE_PROFILE,
} from '@/types/intake';

// --- LEADS ---

export async function createLead(
  initialProfile: CaseProfile,
  consentGiven: boolean
): Promise<string> {
  const now = new Date().toISOString();
  const leadData = {
    status: 'intake' as LeadStatus,
    caseProfile: initialProfile,
    completeness: 0,
    consentGiven,
    consentTimestamp: consentGiven ? now : null,
    files: [],
    lawyerNotes: '',
    lawyerQuestions: [],
    createdAt: now,
    updatedAt: now,
  };

  const docRef = await addDoc(collection(db, 'intakeLeads'), leadData);
  return docRef.id;
}

export async function getLead(leadId: string): Promise<IntakeLead | null> {
  const docRef = doc(db, 'intakeLeads', leadId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) return null;
  return { id: docSnap.id, ...docSnap.data() } as IntakeLead;
}

export async function updateLead(
  leadId: string,
  data: Partial<Omit<IntakeLead, 'id' | 'createdAt'>>
): Promise<void> {
  const docRef = doc(db, 'intakeLeads', leadId);
  await updateDoc(docRef, {
    ...data,
    updatedAt: new Date().toISOString(),
  });
}

export async function updateLeadProfile(
  leadId: string,
  profile: CaseProfile,
  completeness: number
): Promise<void> {
  await updateLead(leadId, { caseProfile: profile, completeness });
}

export async function updateLeadStatus(
  leadId: string,
  status: LeadStatus
): Promise<void> {
  await updateLead(leadId, { status });
}

export async function getLeadsByStatus(
  status?: LeadStatus
): Promise<IntakeLead[]> {
  const leadsCollection = collection(db, 'intakeLeads');
  let q;
  if (status) {
    q = query(leadsCollection, where('status', '==', status), orderBy('createdAt', 'desc'));
  } else {
    q = query(leadsCollection, orderBy('createdAt', 'desc'));
  }

  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as IntakeLead));
}

// --- MENSAJES ---

export async function addMessage(
  leadId: string,
  role: 'user' | 'assistant' | 'system',
  content: string
): Promise<string> {
  const msgData = {
    leadId,
    role,
    content,
    timestamp: new Date().toISOString(),
  };

  const docRef = await addDoc(collection(db, 'intakeMessages'), msgData);
  return docRef.id;
}

export async function getMessages(leadId: string): Promise<IntakeMessage[]> {
  const q = query(
    collection(db, 'intakeMessages'),
    where('leadId', '==', leadId),
    orderBy('timestamp', 'asc')
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as IntakeMessage));
}

export function formatMessagesForLLM(messages: IntakeMessage[]): string {
  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      const prefix = m.role === 'user' ? 'CLIENTE' : 'ASISTENTE';
      return `${prefix}: ${m.content}`;
    })
    .join('\n\n');
}

// --- RESÚMENES ---

export async function saveSummary(
  leadId: string,
  summaryContent: Omit<IntakeSummary, 'id' | 'leadId' | 'createdAt'>
): Promise<string> {
  const summaryData = {
    leadId,
    ...summaryContent,
    createdAt: new Date().toISOString(),
  };

  const docRef = await addDoc(collection(db, 'intakeSummaries'), summaryData);
  return docRef.id;
}

export async function getSummary(leadId: string): Promise<IntakeSummary | null> {
  const q = query(
    collection(db, 'intakeSummaries'),
    where('leadId', '==', leadId),
    orderBy('createdAt', 'desc')
  );

  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const first = snapshot.docs[0];
  return { id: first.id, ...first.data() } as IntakeSummary;
}

// --- USUARIOS ABOGADO ---

export type LawyerUser = {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: 'admin' | 'lawyer';
  createdAt: string;
};

export async function getLawyerByEmail(
  email: string
): Promise<LawyerUser | null> {
  const q = query(
    collection(db, 'lawyerUsers'),
    where('email', '==', email.toLowerCase())
  );

  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const first = snapshot.docs[0];
  return { id: first.id, ...first.data() } as LawyerUser;
}

export async function createLawyerUser(
  email: string,
  passwordHash: string,
  name: string,
  role: 'admin' | 'lawyer' = 'lawyer'
): Promise<string> {
  const userData = {
    email: email.toLowerCase(),
    passwordHash,
    name,
    role,
    createdAt: new Date().toISOString(),
  };

  const docRef = await addDoc(collection(db, 'lawyerUsers'), userData);
  return docRef.id;
}

// --- ARCHIVOS ---

export async function addFileToLead(
  leadId: string,
  file: { name: string; url: string; type: string; size: number }
): Promise<void> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error('Lead no encontrado');

  const files = [
    ...lead.files,
    { ...file, uploadedAt: new Date().toISOString() },
  ];

  await updateLead(leadId, { files });
}
