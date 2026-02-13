import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Consulta Legal - Pre-evaluación',
  description: 'Sistema de atención automatizada para consultas legales. Pre-evaluación de casos.',
};

export default function IntakeLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
