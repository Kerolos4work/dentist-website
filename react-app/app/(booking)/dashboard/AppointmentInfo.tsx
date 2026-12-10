import type { Appointment } from '@/lib/appointments/types';
import { paymentLabels, statusLabels } from '@/lib/appointments/labels';
import styles from '../booking.module.css';

type PatientProfile = { full_name: string | null; phone: string | null };

export default function AppointmentInfo({
  appointment,
  profiles,
}: {
  appointment: Appointment;
  profiles: Record<string, PatientProfile>;
}) {
  const profile = appointment.patient_id
    ? profiles[appointment.patient_id]
    : undefined;
  const patientName = appointment.patient_name ?? profile?.full_name ?? '—';
  const patientPhone = appointment.patient_phone ?? profile?.phone ?? '—';

  return (
    <>
      <div className={styles.itemHead}>
        <h3 className={styles.itemTitle}>{appointment.service_label}</h3>
        <span className={styles.badge}>{statusLabels[appointment.status]}</span>
      </div>
      <div className={styles.itemMeta}>
        <div>
          <span>المريض</span>
          <b>{patientName}</b>
        </div>
        <div>
          <span>الهاتف</span>
          <b dir="ltr">{patientPhone}</b>
        </div>
        <div>
          <span>رقم الحجز</span>
          <b dir="ltr">{appointment.booking_reference}</b>
        </div>
        <div>
          <span>اليوم</span>
          <b dir="ltr">{appointment.appointment_date}</b>
        </div>
        <div>
          <span>الوقت المتوقع للكشف</span>
          <b dir="ltr">{appointment.start_time.slice(0, 5)}</b>
        </div>
        <div>
          <span>رقم الدور</span>
          <b dir="ltr">{appointment.queue_number ?? '—'}</b>
        </div>
        <div>
          <span>الانتظار المتوقع</span>
          <b>
            {appointment.expected_wait_minutes === null
              ? '—'
              : `${appointment.expected_wait_minutes} دقيقة`}
          </b>
        </div>
        <div>
          <span>وصول الطبيب</span>
          <b dir="ltr">
            {appointment.doctor_arrival_time?.slice(0, 5) ?? '—'}
          </b>
        </div>
        <div>
          <span>الدفع</span>
          <b>{paymentLabels[appointment.payment_status]}</b>
        </div>
      </div>
      {appointment.patient_note ? (
        <p className={styles.cardNote}>ملاحظة: {appointment.patient_note}</p>
      ) : null}
      {appointment.nurse_note ? (
        <p className={styles.cardNote}>
          ملاحظة داخلية: {appointment.nurse_note}
        </p>
      ) : null}
    </>
  );
}
