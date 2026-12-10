import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getClosedDates,
  getDoctorSessions,
  getDoctorSettings,
  getSessionContext,
} from '@/lib/appointments/data';
import PageHeader from '../_components/PageHeader';
import SettingsForm from '../_components/SettingsForm';
import adminStyles from '../_components/admin.module.css';

export const metadata: Metadata = {
  title: 'الإعدادات',
  description: 'سياسات الحجز وإعدادات الدفع.',
};

export default async function AdminSettingsPage() {
  const session = await getSessionContext();
  const role = session.profile?.role;
  if (!role || !['doctor', 'admin'].includes(role)) {
    notFound();
  }

  const [settings, sessions, closedDates] = await Promise.all([
    getDoctorSettings(),
    getDoctorSessions(),
    getClosedDates(),
  ]);

  return (
    <>
      <PageHeader
        kicker="CLINIC / SETTINGS"
        title="الإعدادات"
        lead="سياسات الحجز وطريقة التأكيد ومزودو الدفع. الجدول نفسه يُدار من صفحة الجدول."
        actions={
          <Link href="/admin/schedule" className={adminStyles.linkButton}>
            تعديل الجدول
          </Link>
        }
      />
      <SettingsForm
        settings={settings}
        sessions={sessions}
        closedDates={closedDates}
      />
    </>
  );
}
