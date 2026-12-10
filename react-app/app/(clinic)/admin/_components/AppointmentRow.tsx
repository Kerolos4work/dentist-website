import type { Appointment } from '@/lib/appointments/types';
import { patientName, patientPhone } from '@/lib/appointments/admin-view';
import StatusPill from './StatusPill';
import styles from './admin.module.css';

type Profile = { full_name: string | null; phone: string | null };

export default function AppointmentRow({
  appointment,
  profiles,
  actions,
}: {
  appointment: Appointment;
  profiles: Record<string, Profile>;
  actions?: React.ReactNode;
}) {
  return (
    <article className={styles.queueRow}>
      <div className={styles.queueTime}>
        <b dir="ltr">{appointment.start_time.slice(0, 5)}</b>
        <small dir="ltr">{appointment.appointment_date}</small>
      </div>
      <div className={styles.queueMain}>
        <div className={styles.queueHead}>
          <strong>{appointment.service_label}</strong>
          <StatusPill status={appointment.status} />
        </div>
        <div className={styles.queueMeta}>
          <span>
            المريض <b>{patientName(appointment, profiles)}</b>
          </span>
          <span>
            الهاتف <b dir="ltr">{patientPhone(appointment, profiles)}</b>
          </span>
          <span>
            المرجع <b dir="ltr">{appointment.booking_reference}</b>
          </span>
          <span>
            الدور <b>{appointment.queue_number ?? '—'}</b>
          </span>
          <span>
            الانتظار{' '}
            <b>
              {appointment.expected_wait_minutes === null
                ? '—'
                : `${appointment.expected_wait_minutes} دقيقة`}
            </b>
          </span>
        </div>
        {appointment.patient_note ? (
          <p className={styles.queueNote}>ملاحظة المريض: {appointment.patient_note}</p>
        ) : null}
        {appointment.nurse_note ? (
          <p className={styles.queueNote}>ملاحظة داخلية: {appointment.nurse_note}</p>
        ) : null}
        {actions ? <div className={styles.queueActions}>{actions}</div> : null}
      </div>
    </article>
  );
}
