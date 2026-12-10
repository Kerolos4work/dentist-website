import type { Metadata } from 'next';
import {
  getPatientProfiles,
  getSessionContext,
  getStaffAppointments,
} from '@/lib/appointments/data';
import { buildPatientIndex } from '@/lib/appointments/admin-view';
import type { Role } from '@/lib/appointments/types';
import EmptyState from '../_components/EmptyState';
import Notice from '../_components/Notice';
import PageHeader from '../_components/PageHeader';
import PatientDirectory from '../_components/PatientDirectory';
import styles from '../_components/admin.module.css';

export const metadata: Metadata = {
  title: 'المرضى',
  description: 'دليل مرضى العيادة وتاريخ حجوزاتهم.',
};

export default async function AdminPatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string }>;
}) {
  const session = await getSessionContext();
  const role = (session.profile?.role ?? 'patient') as Role;
  const params = await searchParams;
  const q = (params.q ?? '').trim();
  const sort = params.sort === 'visits' ? 'visits' : 'recent';
  const canManage = role === 'nurse' || role === 'admin';

  const [appointments, profiles] = await Promise.all([
    getStaffAppointments(role),
    getPatientProfiles(),
  ]);

  let entries = buildPatientIndex(appointments, profiles);

  if (q) {
    const needle = q.toLowerCase();
    const digits = q.replace(/\D/g, '');
    entries = entries.filter(
      (entry) =>
        entry.name.toLowerCase().includes(needle) ||
        (digits.length > 0 && entry.phone.replace(/\D/g, '').includes(digits))
    );
  }

  entries.sort((a, b) =>
    sort === 'visits'
      ? b.visits - a.visits || b.lastVisit.localeCompare(a.lastVisit)
      : b.lastVisit.localeCompare(a.lastVisit) || b.visits - a.visits
  );

  return (
    <>
      <PageHeader
        kicker="CLINIC / PATIENTS"
        title="المرضى"
        lead="دليل المرضى وتاريخ زياراتهم، مأخوذ من الحجوزات التي تسمح لك صلاحيتك برؤيتها."
      />

      <div className={styles.filterBar}>
        <form className={styles.searchForm} action="/admin/patients" method="get">
          <input
            className={styles.searchInput}
            name="q"
            defaultValue={q}
            placeholder="بحث بالاسم أو الهاتف"
            aria-label="بحث في المرضى"
          />
          <select
            className={styles.searchInput}
            name="sort"
            defaultValue={sort}
            aria-label="ترتيب المرضى"
          >
            <option value="recent">الأحدث زيارة</option>
            <option value="visits">الأكثر زيارات</option>
          </select>
          <button type="submit" className={styles.searchButton}>
            تطبيق
          </button>
        </form>
      </div>

      {!canManage ? (
        <Notice>عرض الطبيب يقتصر على مرضى الحجوزات المؤكدة والحاضرة والمنتهية.</Notice>
      ) : null}

      <div className={styles.panel}>
        <div className={styles.panelHead}>
          <h2 className={styles.panelTitle}>دليل المرضى</h2>
          <p className={styles.panelHint}>
            {entries.length} مريض · اضغط على المريض لعرض سجل زياراته
          </p>
        </div>
        {entries.length ? (
          <PatientDirectory entries={entries} canManage={canManage} />
        ) : (
          <EmptyState
            title="لا يوجد مرضى مطابقون"
            hint="جرّب اسمًا أو رقم هاتف آخر، أو راجع الحجوزات أولًا."
          />
        )}
      </div>
    </>
  );
}
