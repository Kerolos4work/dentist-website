import type { Appointment, AppointmentStatus } from './types';

export const reviewStatuses: AppointmentStatus[] = [
  'awaiting_payment',
  'needs_review',
];

export const activeStatuses: AppointmentStatus[] = ['confirmed', 'arrived'];

export const doctorStatuses: AppointmentStatus[] = [
  'confirmed',
  'arrived',
  'completed',
];

type PatientProfile = { full_name: string | null; phone: string | null };

export function patientName(
  appointment: Appointment,
  profiles: Record<string, PatientProfile>
) {
  return (
    appointment.patient_name ??
    (appointment.patient_id ? profiles[appointment.patient_id]?.full_name : null) ??
    '—'
  );
}

export function patientPhone(
  appointment: Appointment,
  profiles: Record<string, PatientProfile>
) {
  return (
    appointment.patient_phone ??
    (appointment.patient_id ? profiles[appointment.patient_id]?.phone : null) ??
    '—'
  );
}

export function byAppointmentTime(a: Appointment, b: Appointment) {
  return (
    a.appointment_date.localeCompare(b.appointment_date) ||
    a.start_time.localeCompare(b.start_time)
  );
}

export function countByStatus(items: Appointment[]) {
  return items.reduce<Record<string, number>>((counts, item) => {
    counts[item.status] = (counts[item.status] ?? 0) + 1;
    return counts;
  }, {});
}

export function countIn(items: Appointment[], statuses: AppointmentStatus[]) {
  return items.filter((item) => statuses.includes(item.status)).length;
}

function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

export function nextAppointment(
  items: Appointment[],
  today: string,
  statuses: AppointmentStatus[] = activeStatuses
) {
  const time = currentTime();
  return (
    items
      .filter(
        (item) =>
          statuses.includes(item.status) &&
          (item.appointment_date > today ||
            (item.appointment_date === today && item.start_time >= time))
      )
      .sort(byAppointmentTime)[0] ?? null
  );
}

const weekdayLabels = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

export function nextDays(today: string, days = 7) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    const iso = date.toISOString().slice(0, 10);
    return { iso, label: weekdayLabels[date.getUTCDay()] };
  });
}

export function weekLoad(items: Appointment[], today: string, days = 7) {
  const ignored: AppointmentStatus[] = ['cancelled', 'declined'];
  return nextDays(today, days).map((day) => ({
    ...day,
    count: items.filter(
      (item) =>
        item.appointment_date === day.iso && !ignored.includes(item.status)
    ).length,
  }));
}
