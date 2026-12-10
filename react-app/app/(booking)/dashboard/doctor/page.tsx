import { notFound, redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/appointments/data';

export default async function DoctorDashboardPage() {
  const session = await getSessionContext();
  const role = session.profile?.role ?? '';

  if (['nurse', 'doctor', 'admin'].includes(role)) {
    redirect('/admin');
  }

  notFound();
}
