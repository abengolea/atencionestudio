'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { IntakeChat } from '@/components/intake/IntakeChat';
import { doc, onSnapshot } from 'firebase/firestore';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';
import type { IntakeLead, IntakeMessage } from '@/types/intake';

export default function IntakeChatPage() {
  const params = useParams();
  const leadId = params.leadId as string;
  const [lead, setLead] = useState<IntakeLead | null>(null);
  const [messages, setMessages] = useState<IntakeMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leadId) return;

    // Escuchar cambios en el lead en tiempo real
    const unsubLead = onSnapshot(
      doc(db, 'intakeLeads', leadId),
      (snap) => {
        if (snap.exists()) {
          setLead({ id: snap.id, ...snap.data() } as IntakeLead);
        } else {
          setError('Consulta no encontrada.');
        }
        setIsLoading(false);
      },
      (err) => {
        console.error('Error loading lead:', err);
        setError('Error al cargar la consulta.');
        setIsLoading(false);
      }
    );

    // Cargar mensajes existentes
    const loadMessages = async () => {
      try {
        const q = query(
          collection(db, 'intakeMessages'),
          where('leadId', '==', leadId),
          orderBy('timestamp', 'asc')
        );
        const snapshot = await getDocs(q);
        const msgs = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as IntakeMessage)
        );
        setMessages(msgs);
      } catch (err) {
        console.error('Error loading messages:', err);
      }
    };
    loadMessages();

    return () => unsubLead();
  }, [leadId]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando consulta...</p>
        </div>
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-lg font-medium text-destructive">{error || 'Error desconocido'}</p>
          <a
            href="/intake"
            className="mt-4 inline-block text-primary hover:underline"
          >
            Iniciar nueva consulta
          </a>
        </div>
      </div>
    );
  }

  if (!lead.consentGiven) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-lg font-medium">Consentimiento no otorgado</p>
          <a
            href="/intake"
            className="mt-4 inline-block text-primary hover:underline"
          >
            Iniciar nueva consulta
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-2 sm:p-4">
      <div className="max-w-2xl mx-auto">
        <IntakeChat
          leadId={leadId}
          initialMessages={messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
          }))}
          initialCompleteness={lead.completeness}
          initialStatus={lead.status}
        />
      </div>
    </div>
  );
}
