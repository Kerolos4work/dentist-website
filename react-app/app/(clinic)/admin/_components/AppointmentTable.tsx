import {
  activeStatuses,
  patientName,
  patientPhone,
  reviewStatuses,
} from '@/lib/appointments/admin-view';
import { paymentLabels } from '@/lib/appointments/labels';
import type { Appointment } from '@/lib/appointments/types';
import AppointmentActions from './AppointmentActions';
import AppointmentDetails from './AppointmentDetails';
import StatusPill from './StatusPill';
import styles from './admin.module.css';

type Profile = { full_name: string | null; phone: string | null };

export default function AppointmentTable({
  items,
  profiles,
  canManage,
}: {
  items: Appointment[];
  profiles: Record<string, Profile>;
  canManage: boolean;
}) {
  return (
    <div className={styles.tableWrap}>
      <div className={styles.tableHead} aria-hidden="true">
        <span>الوقت</span>
        <span>المريض</span>
        <span>الخدمة</span>
        <span>المرجع</span>
        <span>الحالة</span>
        <span>الدفع</span>
        <span>تفاصيل</span>
      </div>
      <div className={styles.tableBody}>
        {items.map((item) => {
          const mode = reviewStatuses.includes(item.status)
            ? 'review'
            : activeStatuses.includes(item.status)
              ? 'arrival'
              : null;

          return (
            <details className={styles.tableRow} key={item.id}>
              <summary className={styles.rowSummary}>
                <span className={styles.cellTime}>
                  <b dir="ltr">{item.start_time.slice(0, 5)}</b>
                  <small dir="ltr">{item.appointment_date}</small>
                </span>
                <span className={styles.cellPatient}>
                  <b>{patientName(item, profiles)}</b>
                  <small dir="ltr">{patientPhone(item, profiles)}</small>
                </span>
                <span className={styles.cellService}>{item.service_label}</span>
                <span className={styles.cellRef} dir="ltr">
                  {item.booking_reference}
                </span>
                <span className={styles.cellStatus}>
                  <StatusPill status={item.status} />
                </span>
                <span className={styles.cellPayment}>
                  {paymentLabels[item.payment_status]}
                </span>
                <span className={styles.expandHint} aria-hidden="true">
                  ‹
                </span>
              </summary>
              <div className={styles.rowDetails}>
                <AppointmentDetails appointment={item} profiles={profiles} />
                {canManage && mode ? (
                  <div className={styles.rowActionBar}>
                    <AppointmentActions
                      id={item.id}
                      mode={mode}
                      initialNote={item.nurse_note}
                    />
                  </div>
                ) : null}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
