import { activeStatuses, reviewStatuses } from '@/lib/appointments/admin-view';
import type { PatientIndexEntry } from '@/lib/appointments/admin-view';
import AppointmentActions from './AppointmentActions';
import StatusPill from './StatusPill';
import styles from './admin.module.css';

export default function PatientDirectory({
  entries,
  canManage,
}: {
  entries: PatientIndexEntry[];
  canManage: boolean;
}) {
  return (
    <div className={styles.patientList}>
      {entries.map((entry) => (
        <details className={styles.patientCard} key={entry.key}>
          <summary className={styles.patientSummary}>
            <span className={styles.patientAvatar} aria-hidden="true">
              {entry.name.trim().charAt(0) || '؟'}
            </span>
            <span className={styles.patientIdentity}>
              <b>{entry.name}</b>
              <small dir="ltr">{entry.phone}</small>
            </span>
            <span className={styles.patientStat}>
              <small>زيارات</small>
              <b>{entry.visits}</b>
            </span>
            <span className={styles.patientStat}>
              <small>آخر زيارة</small>
              <b dir="ltr">{entry.lastVisit}</b>
            </span>
            <span className={styles.patientStat}>
              <small>قادمة</small>
              <b>{entry.upcoming}</b>
            </span>
            <span className={styles.expandHint} aria-hidden="true">
              ‹
            </span>
          </summary>
          <div className={styles.patientHistory}>
            {entry.appointments.map((appointment) => {
              const mode = reviewStatuses.includes(appointment.status)
                ? 'review'
                : activeStatuses.includes(appointment.status)
                  ? 'arrival'
                  : null;
              return (
                <article className={styles.historyRow} key={appointment.id}>
                  <span className={styles.historyWhen} dir="ltr">
                    {appointment.appointment_date} · {appointment.start_time.slice(0, 5)}
                  </span>
                  <b className={styles.historyService}>{appointment.service_label}</b>
                  <StatusPill status={appointment.status} />
                  <small className={styles.historyRef} dir="ltr">
                    {appointment.booking_reference}
                  </small>
                  {canManage && mode ? (
                    <div className={styles.historyActions}>
                      <AppointmentActions
                        id={appointment.id}
                        mode={mode}
                        initialNote={appointment.nurse_note}
                      />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </details>
      ))}
    </div>
  );
}
