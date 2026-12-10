import { statusLabels } from '@/lib/appointments/labels';
import type { AppointmentStatus } from '@/lib/appointments/types';
import styles from './admin.module.css';

const pillClasses: Record<AppointmentStatus, string> = {
  awaiting_payment: styles.pillPending,
  needs_review: styles.pillUrgent,
  confirmed: styles.pillActive,
  arrived: styles.pillStrong,
  completed: styles.pillDone,
  declined: styles.pillMuted,
  cancelled: styles.pillMuted,
};

export default function StatusPill({ status }: { status: AppointmentStatus }) {
  return (
    <span className={`${styles.statusPill} ${pillClasses[status]}`}>
      {statusLabels[status]}
    </span>
  );
}
