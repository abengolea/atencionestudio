import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';

export default async function PanelPage() {
  const session = await getSession();
  if (!session) {
    redirect('/panel/login');
  }
  redirect('/panel/casos');
}
