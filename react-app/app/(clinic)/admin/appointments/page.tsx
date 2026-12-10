import type { Metadata } from 'next';
import {
  getPatientProfiles,
  getSessionContext,
  getStaffAppointments,
} from '@/lib/appointments/data';
import {
  activeStatuses,
  byAppointmentTime,
  countIn,
  patientName,
  patientPhone,
  reviewStatuses,
} from '@/lib/appointments/admin-view';
import { todayIso } from '@/lib/appointments/slots';
import type { AppointmentStatus, Role } from '@/lib/appointments/types';
import AppointmentFilters, {
  type FilterTab,
} from '../_components/AppointmentFilters';
import AppointmentTable from '../_components/AppointmentTable';
import EmptyState from '../_components/EmptyState';
import Notice from '../_components/Notice';
import PageHeader from '../_components/PageHeader';
import styles from '../_components/admin.module.css';

export const metadata: Metadata = {
  title: 'الحجوزات',
  description: 'إدارة حجوزات العيادة وجدول المرضى.',
};

type TabKey = 'review' | 'today' | 'upcoming' | 'all' | 'closed';

const closedStatuses: AppointmentStatus[] = [
  'completed',
  'declined',
  'cancelled',
];

function tabFor(value: string | undefined): TabKey {
  return value === 'review' ||
    value === 'today' ||
    value === 'upcoming' ||
    value === 'all' ||
    value === 'closed'
    ? value
    : 'upcoming';
}

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; date?: string }>;
}) {
  const session = await getSessionContext();
  const role = (session.profile?.role ?? 'patient') as Role;
  const params = await searchParams;
  const tab = tabFor(params.tab);
  const q = (params.q ?? '').trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : '';
  const today = todayIso();
  const canManage = role === 'nurse' || role === 'admin';

  const [appointments, profiles] = await Promise.all([
    getStaffAppointments(role),
    getPatientProfiles(),
  ]);

  const tabs: FilterTab[] = [
    { key: 'review', label: 'تحتاج مراجعة', count: countIn(appointments, reviewStatuses) },
    {
      key: 'today',
      label: 'اليوم',
      count: appointments.filter((item) => item.appointment_date === today).length,
    },
    { key: 'upcoming', label: 'قادمة', count: countIn(appointments, activeStatuses) },
    { key: 'all', label: 'الكل', count: appointments.length },
    { key: 'closed', label: 'منتهية/ملغية', count: countIn(appointments, closedStatuses) },
  ];

  let items = appointments;
  if (tab === 'review') {
    items = items.filter((item) => reviewStatuses.includes(item.status));
  } else if (tab === 'today') {
    items = items.filter((item) => item.appointment_date === today);
  } else if (tab === 'upcoming') {
    items = items.filter((item) => activeStatuses.includes(item.status));
  } else if (tab === 'closed') {
    items = items.filter((item) => closedStatuses.includes(item.status));
  }

  if (date) {
    items = items.filter((item) => item.appointment_date === date);
  }

  if (q) {
    const needle = q.toLowerCase();
    items = items.filter((item) =>
      [
        patientName(item, profiles),
        patientPhone(item, profiles),
        item.booking_reference,
        item.service_label,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    );
  }

  items = items.sort(byAppointmentTime);

  return (
    <>
      <PageHeader
        kicker="CLINIC / APPOINTMENTS"
        title="الحجوزات"
        lead="كل الحجوزات ضمن نطاق صلاحيتك. اختر تبويبًا أو ابحث بالاسم أو رقم الهاتف أو رقم الحجز."
      />

      <AppointmentFilters tabs={tabs} active={tab} q={q} date={date} />

      {!canManage ? (
        <Notice>
          عرض الطبيب يقتصر على الحجوزات المؤكدة والحاضرة والمنتهية، بدون أزرار تعديل.
        </Notice>
      ) : null}

      <div className={styles.panel}>
        <div className={styles.panelHead}>
          <h2 className={styles.panelTitle}>قائمة الحجوزات</h2>
          <p className={styles.panelHint}>{items.length} نتيجة · اضغط على الصف لعرض التفاصيل</p>
        </div>
        {items.length ? (
          <AppointmentTable items={items} profiles={profiles} canManage={canManage} />
        ) : (
          <EmptyState
            title="لا توجد حجوزات مطابقة"
            hint="جرّب تبويبًا آخر أو امسح كلمة البحث والتاريخ."
          />
        )}
      </div>
    </>
  );
}
