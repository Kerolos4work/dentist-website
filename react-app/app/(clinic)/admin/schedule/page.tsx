import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSessionContext } from '@/lib/appointments/data';
import EmptyState from '../_components/EmptyState';
import PageHeader from '../_components/PageHeader';

export const metadata: Metadata = {
  title: 'الجدول',
  description: 'جدول الطبيب وأيام العيادة المغلقة.',
};

// Phase 1 placeholder. Phase 5 replaces this with the rebuilt schedule editor.
export default async function AdminSchedulePage() {
  const session = await getSessionContext();
  const role = session.profile?.role;
  if (!role || !['doctor', 'admin'].includes(role)) {
    notFound();
  }

  return (
    <>
      <PageHeader
        kicker="CLINIC / SCHEDULE"
        title="الجدول"
        lead="القواعد الأسبوعية والاستثناءات والأيام المغلقة لجدول الطبيب."
      />
      <EmptyState
        title="محرر الجدول جاهز للبناء"
        hint="سيُعاد بناء محرر الجلسات والتقويم في المرحلة القادمة."
      />
    </>
  );
}
