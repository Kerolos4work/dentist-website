import { paymentLabels } from '@/lib/appointments/labels';
import { patientName, patientPhone } from '@/lib/appointments/admin-view';
import type { Appointment } from '@/lib/appointments/types';
import styles from './admin.module.css';

type Profile = { full_name: string | null; phone: string | null };

function shortDate(value: string | null) {
  return value ? value.replace('T', ' ').slice(0, 16) : '—';
}

export default function AppointmentDetails({
  appointment,
  profiles,
}: {
  appointment: Appointment;
  profiles: Record<string, Profile>;
}) {
  const fields: Array<{ label: string; value: string; ltr?: boolean }> = [
    { label: 'المريض', value: patientName(appointment, profiles) },
    { label: 'الهاتف', value: patientPhone(appointment, profiles), ltr: true },
    { label: 'البريد', value: appointment.patient_email ?? '—' },
    { label: 'الخدمة', value: appointment.service_label },
    { label: 'الرسوم', value: `${appointment.fee_amount} ${appointment.currency}` },
    { label: 'اليوم', value: appointment.appointment_date, ltr: true },
    {
      label: 'الوقت',
      value: `${appointment.start_time.slice(0, 5)}${
        appointment.end_time ? ` – ${appointment.end_time.slice(0, 5)}` : ''
      }`,
      ltr: true,
    },
    { label: 'رقم الدور', value: String(appointment.queue_number ?? '—'), ltr: true },
    {
      label: 'الانتظار المتوقع',
      value:
        appointment.expected_wait_minutes === null
          ? '—'
          : `${appointment.expected_wait_minutes} دقيقة`,
    },
    {
      label: 'وصول الطبيب',
      value: appointment.doctor_arrival_time?.slice(0, 5) ?? '—',
      ltr: true,
    },
    { label: 'الدفع', value: paymentLabels[appointment.payment_status] },
    { label: 'مزود الدفع', value: appointment.payment_provider ?? '—' },
    { label: 'مرجع الدفع', value: appointment.payment_reference ?? '—', ltr: true },
    { label: 'تمت المراجعة', value: shortDate(appointment.reviewed_at), ltr: true },
    { label: 'تسجيل الوصول', value: shortDate(appointment.checked_in_at), ltr: true },
    { label: 'تاريخ الطلب', value: shortDate(appointment.created_at), ltr: true },
  ];

  return (
    <div className={styles.detailGrid}>
      {fields.map((field) => (
        <div className={styles.detailItem} key={field.label}>
          <span>{field.label}</span>
          <b dir={field.ltr ? 'ltr' : undefined}>{field.value}</b>
        </div>
      ))}
      {appointment.patient_note ? (
        <div className={styles.detailNote}>
          ملاحظة المريض: {appointment.patient_note}
        </div>
      ) : null}
      {appointment.nurse_note ? (
        <div className={styles.detailNote}>
          ملاحظة داخلية: {appointment.nurse_note}
        </div>
      ) : null}
    </div>
  );
}
