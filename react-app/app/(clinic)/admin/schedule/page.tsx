import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getClosedDates,
  getDoctorSessions,
  getDoctorSettings,
  getSessionContext,
} from '@/lib/appointments/data';
import { todayIso } from '@/lib/appointments/slots';
import ScheduleEditor from '../_components/ScheduleEditor';

export const metadata: Metadata = {
  title: 'الجدول',
  description: 'جدول الطبيب وأيام العيادة المغلقة.',
};

export default async function AdminSchedulePage() {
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
    <ScheduleEditor
      settings={settings}
      sessions={sessions}
      closedDates={closedDates}
      today={todayIso()}
    />
  );
}
