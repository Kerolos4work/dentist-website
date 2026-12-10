import type { Metadata } from 'next';
import Link from 'next/link';
import {
  getDoctorSessions,
  getPatientProfiles,
  getSessionContext,
  getStaffAppointments,
} from '@/lib/appointments/data';
import {
  activeStatuses,
  byAppointmentTime,
  countByStatus,
  countIn,
  nextAppointment,
  reviewStatuses,
  weekLoad,
} from '@/lib/appointments/admin-view';
import { todayIso } from '@/lib/appointments/slots';
import type { Role } from '@/lib/appointments/types';
import AppointmentActions from './_components/AppointmentActions';
import AppointmentRow from './_components/AppointmentRow';
import EmptyState from './_components/EmptyState';
import MetricTile from './_components/MetricTile';
import Notice from './_components/Notice';
import OverviewWeek from './_components/OverviewWeek';
import PageHeader from './_components/PageHeader';
import styles from './_components/admin.module.css';

export const metadata: Metadata = {
  title: 'لوحة العيادة',
  description: 'إدارة حجوزات العيادة وجدول الطبيب وإعدادات الحجز.',
};

const roleLabels: Record<string, string> = {
  nurse: 'ممرضة',
  doctor: 'طبيب',
  admin: 'مدير',
};

export default async function AdminPage() {
  const session = await getSessionContext();
  const role = (session.profile?.role ?? 'patient') as Role;
  const today = todayIso();
  const canManageAppointments = role === 'nurse' || role === 'admin';
  const canManageSchedule = role === 'doctor' || role === 'admin';

  const [appointments, profiles, sessions] = await Promise.all([
    getStaffAppointments(role),
    getPatientProfiles(),
    canManageSchedule ? getDoctorSessions() : Promise.resolve([]),
  ]);

  const todayItems = appointments
    .filter((item) => item.appointment_date === today)
    .sort(byAppointmentTime);
  const reviewItems = appointments
    .filter((item) => reviewStatuses.includes(item.status))
    .sort(byAppointmentTime);
  const upcomingItems = appointments
    .filter((item) => activeStatuses.includes(item.status))
    .sort(byAppointmentTime);
  const next = nextAppointment(appointments, today);
  const counts = countByStatus(todayItems);
  const week = weekLoad(appointments, today);

  return (
    <>
      <PageHeader
        kicker="CLINIC / OVERVIEW"
        title="لوحة العيادة"
        lead={`متابعة الحجوزات وإدارة جدول الطبيب من مكان واحد. الصلاحيات مطابقة لدورك: ${
          roleLabels[role] ?? role
        }.`}
        actions={
          <Link href="/appointments" className={styles.linkButton}>
            حجز جديد
          </Link>
        }
      />

      <div className={styles.metricGrid}>
        <MetricTile
          label="حجوزات اليوم"
          value={todayItems.length}
          hint={today}
          tone="cyan"
        />
        <MetricTile
          label="تحتاج مراجعة"
          value={countIn(appointments, reviewStatuses)}
          hint="طلبات غير مؤكدة"
          tone="red"
        />
        <MetricTile
          label="مؤكدة وحاضرة"
          value={countIn(appointments, activeStatuses)}
          hint=" ضمن الحجوزات المعروضة"
        />
        <MetricTile
          label="منتهية اليوم"
          value={counts.completed ?? 0}
          hint="حالات مكتملة"
        />
        <MetricTile
          label="الموعد القادم"
          value={next ? next.start_time.slice(0, 5) : '—'}
          hint={next ? `${next.appointment_date} · ${next.service_label}` : undefined}
        />
      </div>

      {canManageSchedule && sessions.length === 0 ? (
        <Notice>
          لم يُضبط جدول العيادة بعد. لن تظهر مواعيد للحجز حتى تُضاف الجلسات.{' '}
          <Link href="/admin/schedule">ضبط الجدول</Link>
        </Notice>
      ) : null}

      <div className={styles.panelGrid}>
        <section className={styles.panel} aria-labelledby="overview-queue-title">
          <div className={styles.panelHead}>
            <h2 id="overview-queue-title" className={styles.panelTitle}>
              طابور اليوم
            </h2>
            <p className={styles.panelHint}>
              {today} · {todayItems.length} حجز · مرتب حسب الوقت
            </p>
          </div>
          {todayItems.length ? (
            <div className={styles.queueList}>
              {todayItems.map((item) => (
                <AppointmentRow
                  key={item.id}
                  appointment={item}
                  profiles={profiles}
                  actions={
                    canManageAppointments && activeStatuses.includes(item.status) ? (
                      <AppointmentActions
                        id={item.id}
                        mode="arrival"
                        initialNote={item.nurse_note}
                      />
                    ) : undefined
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="لا توجد حجوزات اليوم"
              hint="ستظهر حجوزات اليوم هنا فور إنشائها."
            />
          )}
        </section>

        <section className={styles.panel} aria-labelledby="overview-review-title">
          <div className={styles.panelHead}>
            <h2 id="overview-review-title" className={styles.panelTitle}>
              يحتاج إجراء
            </h2>
            <p className={styles.panelHint}>طلبات بانتظار المراجعة أو الدفع</p>
          </div>
          {reviewItems.length ? (
            <div className={styles.queueList}>
              {reviewItems.slice(0, 5).map((item) => (
                <AppointmentRow
                  key={item.id}
                  appointment={item}
                  profiles={profiles}
                  actions={
                    canManageAppointments ? (
                      <AppointmentActions
                        id={item.id}
                        mode="review"
                        initialNote={item.nurse_note}
                      />
                    ) : undefined
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState title="لا توجد طلبات تحتاج مراجعة." />
          )}
        </section>
      </div>

      <section className={styles.panel} aria-labelledby="overview-week-title">
        <div className={styles.panelHead}>
          <h2 id="overview-week-title" className={styles.panelTitle}>
            الأيام القادمة
          </h2>
          <p className={styles.panelHint}>عدد الحجوزات غير الملغاة لكل يوم</p>
        </div>
        <OverviewWeek days={week} />
      </section>

      {!canManageAppointments && upcomingItems.length === 0 ? (
        <p className={styles.panelHint} style={{ marginTop: 14 }}>
          عرض الطبيب يقتصر على الحجوزات المؤكدة والحاضرة والمنتهية.
        </p>
      ) : null}
    </>
  );
}
