import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getSessionContext } from '@/lib/appointments/data';

export const metadata: Metadata = {
  title: 'لوحة التحكم',
  description: 'دخول الممرضة والطبيب لإدارة حجوزات العيادة.',
};

export default async function DashboardEntryPage() {
  const session = await getSessionContext();
  const role = session.profile?.role ?? '';

  if (['nurse', 'doctor', 'admin'].includes(role)) {
    redirect('/admin');
  }

  notFound();
}
