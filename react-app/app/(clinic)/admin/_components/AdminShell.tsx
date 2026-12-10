import Link from 'next/link';
import type { Role } from '@/lib/appointments/types';
import AdminNav from './AdminNav';
import NavIcon from './NavIcon';
import Topbar from './Topbar';
import styles from './shell.module.css';

export default function AdminShell({
  role,
  email,
  children,
}: {
  role: Role;
  email: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>د.ع</span>
          <span className={styles.brandText}>
            د. عادل يسري
            <small>لوحة العيادة</small>
          </span>
        </div>

        <AdminNav role={role} />

        <div className={styles.sidebarFoot}>
          <Link href="/" className={styles.siteLink}>
            <NavIcon name="external" />
            <span>عرض الموقع</span>
          </Link>
        </div>
      </aside>

      <div className={styles.workspace}>
        <Topbar role={role} email={email} />
        <main id="main" className={styles.content}>
          {children}
        </main>
      </div>

      <div className={styles.mobileBar}>
        <AdminNav role={role} variant="mobile" />
      </div>
    </div>
  );
}
