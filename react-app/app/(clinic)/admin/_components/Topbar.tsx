'use client';

import { usePathname } from 'next/navigation';
import type { Role } from '@/lib/appointments/types';
import SignOutButton from './SignOutButton';
import styles from './shell.module.css';

const roleLabels: Record<string, string> = {
  nurse: 'ممرضة',
  doctor: 'طبيب',
  admin: 'مدير',
};

const pageLabels: Record<string, string> = {
  '/admin': 'نظرة عامة',
  '/admin/appointments': 'الحجوزات',
  '/admin/patients': 'المرضى',
  '/admin/schedule': 'الجدول',
  '/admin/settings': 'الإعدادات',
};

function labelFor(pathname: string) {
  if (pageLabels[pathname]) return pageLabels[pathname];
  const parent = Object.keys(pageLabels)
    .filter((key) => key !== '/admin' && pathname.startsWith(`${key}/`))
    .sort((a, b) => b.length - a.length)[0];
  return parent ? pageLabels[parent] : 'لوحة العيادة';
}

export default function Topbar({
  role,
  email,
}: {
  role: Role;
  email: string | null;
}) {
  const pathname = usePathname();

  return (
    <header className={styles.topbar}>
      <div className={styles.crumbs}>
        <span>لوحة العيادة</span>
        <span className={styles.crumbSep}>/</span>
        <strong>{labelFor(pathname)}</strong>
      </div>
      <div className={styles.identity}>
        <span className={styles.role}>{roleLabels[role] ?? role}</span>
        {email ? (
          <span className={styles.email} dir="ltr" title={email}>
            {email}
          </span>
        ) : null}
        <SignOutButton />
      </div>
    </header>
  );
}
