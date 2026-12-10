import type { Metadata } from 'next';
import EmptyState from '../_components/EmptyState';
import PageHeader from '../_components/PageHeader';

export const metadata: Metadata = {
  title: 'المرضى',
  description: 'دليل مرضى العيادة وتاريخ حجوزاتهم.',
};

// Phase 1 placeholder. Phase 4 replaces this with the patient directory.
export default function AdminPatientsPage() {
  return (
    <>
      <PageHeader
        kicker="CLINIC / PATIENTS"
        title="المرضى"
        lead="ملخص المرضى وتاريخ زياراتهم ضمن نطاق صلاحيتك."
      />
      <EmptyState
        title="دليل المرضى جاهز للبناء"
        hint="ستظهر هنا أسماء المرضى وعدد زياراتهم في المرحلة القادمة."
      />
    </>
  );
}
