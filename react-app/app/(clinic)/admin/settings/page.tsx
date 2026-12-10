import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSessionContext } from '@/lib/appointments/data';
import EmptyState from '../_components/EmptyState';
import PageHeader from '../_components/PageHeader';

export const metadata: Metadata = {
  title: 'الإعدادات',
  description: 'سياسات الحجز وإعدادات الدفع.',
};

// Phase 1 placeholder. Phase 6 replaces this with the policies form.
export default async function AdminSettingsPage() {
  const session = await getSessionContext();
  const role = session.profile?.role;
  if (!role || !['doctor', 'admin'].includes(role)) {
    notFound();
  }

  return (
    <>
      <PageHeader
        kicker="CLINIC / SETTINGS"
        title="الإعدادات"
        lead="سياسات الحجز وطريقة التأكيد ومزودو الدفع."
      />
      <EmptyState
        title="إعدادات الحجز جاهزة للبناء"
        hint="ستنقل هنا سياسات الحجز بشكل مستقل عن الجدول في المرحلة القادمة."
      />
    </>
  );
}
