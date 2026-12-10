import type { Metadata } from 'next';
import {
  getClosedDates,
  getDoctorSessions,
  getDoctorSettings,
  getPatientProfiles,
  getSessionContext,
  getStaffAppointments,
} from '@/lib/appointments/data';
import { todayIso } from '@/lib/appointments/slots';
import type { Role } from '@/lib/appointments/types';
import AppointmentInfo from '../dashboard/AppointmentInfo';
import NurseActions from '../dashboard/nurse/NurseActions';
import ClinicSettingsForm from '../dashboard/settings/ClinicSettingsForm';
import SignIn from '../SignIn';
import styles from '../booking.module.css';

export const metadata: Metadata = {
  title: 'لوحة العيادة',
  description: 'إدارة حجوزات العيادة وجدول الطبيب وإعدادات الحجز.',
};

const clinicRoles: Role[] = ['nurse', 'doctor', 'admin'];

const roleLabels: Record<string, string> = {
  nurse: 'ممرضة',
  doctor: 'طبيب',
  admin: 'مدير',
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSessionContext();
  const role = session.profile?.role ?? 'patient';
  const { error } = await searchParams;

  if (!session.userId || !clinicRoles.includes(role)) {
    return (
      <div className={styles.page}>
        <header className={styles.head}>
          <p className={styles.kicker}>STAFF / SIGN IN</p>
          <h1 className={styles.title}>لوحة العيادة</h1>
          <p className={styles.lead}>
            سجّل الدخول بـ Google للوصول إلى لوحة العيادة.
          </p>
        </header>
        <div className={styles.card}>
          {error === 'forbidden' ? (
            <p className={`${styles.message} ${styles.error}`}>
              هذا الحساب لا يملك صلاحية دخول لوحة الموظفين.
            </p>
          ) : null}
          {error === 'auth' ? (
            <p className={`${styles.message} ${styles.error}`}>
              تعذّر إتمام الدخول. حاول مرة أخرى.
            </p>
          ) : null}
          <SignIn next="/admin" />
        </div>
      </div>
    );
  }

  const canManageAppointments = role === 'nurse' || role === 'admin';
  const canManageSchedule = role === 'doctor' || role === 'admin';

  const appointments = canManageAppointments
    ? await getStaffAppointments('nurse')
    : await getStaffAppointments('doctor');
  const profiles = await getPatientProfiles();

  const schedule = canManageSchedule
    ? await Promise.all([
        getDoctorSettings(),
        getDoctorSessions(),
        getClosedDates(),
      ])
    : null;

  const review = appointments.filter((item) =>
    ['awaiting_payment', 'needs_review'].includes(item.status)
  );
  const upcoming = appointments.filter((item) =>
    ['confirmed', 'arrived'].includes(item.status)
  );
  const doctorList = appointments.filter((item) =>
    ['confirmed', 'arrived', 'completed'].includes(item.status)
  );

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.kicker}>CLINIC / ADMIN</p>
        <h1 className={styles.title}>لوحة العيادة</h1>
        <p className={styles.lead}>
          متابعة الحجوزات وإدارة جدول الطبيب وإعدادات الحجز من مكان واحد.
          الصلاحيات مطابقة لدورك: {roleLabels[role] ?? role}.
        </p>
        <nav className={styles.tabs} aria-label="أقسام لوحة العيادة">
          <a href="#appointments" className={styles.tab}>
            الحجوزات
          </a>
          {canManageSchedule ? (
            <a href="#clinic-settings" className={styles.tab}>
              إعدادات الحجز
            </a>
          ) : null}
        </nav>
      </header>

      <section id="appointments" aria-labelledby="admin-appointments-title">
        <h2 id="admin-appointments-title" className={styles.cardTitle}>
          الحجوزات
        </h2>

        {canManageAppointments ? (
          <>
            <h3 className={styles.cardTitle}>طلبات تحتاج مراجعة</h3>
            <div className={styles.list}>
              {review.length ? (
                review.map((appointment) => (
                  <article key={appointment.id} className={styles.item}>
                    <AppointmentInfo appointment={appointment} profiles={profiles} />
                    <NurseActions
                      id={appointment.id}
                      mode="review"
                      initialNote={appointment.nurse_note}
                    />
                  </article>
                ))
              ) : (
                <div className={styles.empty}>لا توجد طلبات تحتاج مراجعة.</div>
              )}
            </div>

            <h3 className={styles.cardTitle}>الحاضرون والمؤكدون</h3>
            <div className={styles.list}>
              {upcoming.length ? (
                upcoming.map((appointment) => (
                  <article key={appointment.id} className={styles.item}>
                    <AppointmentInfo appointment={appointment} profiles={profiles} />
                    <NurseActions
                      id={appointment.id}
                      mode="arrival"
                      initialNote={appointment.nurse_note}
                    />
                  </article>
                ))
              ) : (
                <div className={styles.empty}>لا توجد مواعيد قادمة.</div>
              )}
            </div>
          </>
        ) : (
          <>
            <p className={styles.cardNote}>
              المرضى المؤكدون فقط. عرض للقراءة؛ إدارة الحضور تتم من الممرضة.
            </p>
            <div className={styles.list}>
              {doctorList.length ? (
                doctorList.map((appointment) => (
                  <article key={appointment.id} className={styles.item}>
                    <AppointmentInfo appointment={appointment} profiles={profiles} />
                  </article>
                ))
              ) : (
                <div className={styles.empty}>لا توجد مواعيد مؤكدة بعد.</div>
              )}
            </div>
          </>
        )}
      </section>

      {schedule ? (
        <section id="clinic-settings" aria-labelledby="admin-settings-title">
          <h2 id="admin-settings-title" className={styles.cardTitle}>
            إعدادات الحجز
          </h2>
          <ClinicSettingsForm
            settings={schedule[0]}
            sessions={schedule[1]}
            closedDates={schedule[2]}
            today={todayIso()}
          />
        </section>
      ) : null}
    </div>
  );
}
