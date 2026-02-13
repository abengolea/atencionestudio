import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // La página de login no necesita auth
  return <>{children}</>;
}
