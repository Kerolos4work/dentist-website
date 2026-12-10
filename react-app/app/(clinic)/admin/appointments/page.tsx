import type { Metadata } from 'next';
import EmptyState from '../_components/EmptyState';
import PageHeader from '../_components/PageHeader';

export const metadata: Metadata = {
  title: 'الحجوزات',
  description: 'إدارة حجوزات العيادة وجدول المرضى.',
};

// Phase 1 placeholder. Phase 3 replaces this with the filterable workspace.
export default function AdminAppointmentsPage() {
  return (
    <>
      <PageHeader
        kicker="CLINIC / QUEUE"
        title="الحجوزات"
        lead="متابعة طلبات الحجز وتحديث حالات الحضور من مكان واحد."
      />
      <EmptyState
        title="مساحة الحجوزات جاهزة للبناء"
        hint="ستنتقل هنا قائمة الحجوزات مع الفلاتر والإجراءات في المرحلة القادمة."
      />
    </>
  );
}
