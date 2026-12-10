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

export type PatientIndexEntry = {
  key: string;
  patientId: string | null;
  name: string;
  phone: string;
  visits: number;
  lastVisit: string;
  upcoming: number;
  appointments: Appointment[];
};

function patientKey(appointment: Appointment) {
  if (appointment.patient_id) return `id:${appointment.patient_id}`;
  const digits = (appointment.patient_phone ?? '').replace(/\D/g, '');
  return digits ? `phone:${digits}` : `ref:${appointment.booking_reference}`;
}

// Built only from appointments the role is already allowed to see. No new
// query and no new table access is introduced by the patient directory.
export function buildPatientIndex(
  appointments: Appointment[],
  profiles: Record<string, PatientProfile>
): PatientIndexEntry[] {
  const index = new Map<string, PatientIndexEntry>();

  for (const appointment of appointments) {
    const key = patientKey(appointment);
    const entry = index.get(key) ?? {
      key,
      patientId: appointment.patient_id,
      name: patientName(appointment, profiles),
      phone: patientPhone(appointment, profiles),
      visits: 0,
      lastVisit: appointment.appointment_date,
      upcoming: 0,
      appointments: [],
    };

    entry.visits += 1;
    entry.appointments.push(appointment);
    if (activeStatuses.includes(appointment.status)) {
      entry.upcoming += 1;
    }
    if (appointment.appointment_date > entry.lastVisit) {
      entry.lastVisit = appointment.appointment_date;
    }
    index.set(key, entry);
  }

  return [...index.values()].map((entry) => ({
    ...entry,
    appointments: [...entry.appointments].sort((a, b) => byAppointmentTime(b, a)),
  }));
}
