'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConsentForm } from '@/components/intake/ConsentForm';

export default function IntakePage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleConsent = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/intake/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consentGiven: true }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || 'Error al iniciar la consulta.');
        return;
      }

      router.push(`/intake/${data.leadId}`);
    } catch {
      alert('Error de conexión. Por favor intente de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  return <ConsentForm onConsent={handleConsent} isLoading={isLoading} />;
}
