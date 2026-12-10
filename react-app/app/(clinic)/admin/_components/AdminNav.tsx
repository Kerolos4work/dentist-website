'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Role } from '@/lib/appointments/types';
import NavIcon, { type IconName } from './NavIcon';
import styles from './shell.module.css';

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  roles: Role[];
};

const allClinic: Role[] = ['nurse', 'doctor', 'admin'];
const scheduleRoles: Role[] = ['doctor', 'admin'];

const items: NavItem[] = [
  { href: '/admin', label: 'نظرة عامة', icon: 'overview', roles: allClinic },
  {
    href: '/admin/appointments',
    label: 'الحجوزات',
    icon: 'appointments',
    roles: allClinic,
  },
  { href: '/admin/patients', label: 'المرضى', icon: 'patients', roles: allClinic },
  { href: '/admin/schedule', label: 'الجدول', icon: 'schedule', roles: scheduleRoles },
  {
    href: '/admin/settings',
    label: 'الإعدادات',
    icon: 'settings',
    roles: scheduleRoles,
  },
];

export default function AdminNav({
  role,
  variant = 'sidebar',
}: {
  role: Role;
  variant?: 'sidebar' | 'mobile';
}) {
  const pathname = usePathname();
  const visible = items.filter((item) => item.roles.includes(role));
  const mobile = variant === 'mobile';

  return (
    <nav
      className={mobile ? styles.mobileNavList : styles.navList}
      aria-label={mobile ? 'تنقل لوحة العيادة السريع' : 'أقسام لوحة العيادة'}
    >
      {visible.map((item) => {
        const active =
          item.href === '/admin'
            ? pathname === '/admin'
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`${mobile ? styles.mobileNavLink : styles.navLink} ${
              active ? (mobile ? styles.mobileNavLinkActive : styles.navLinkActive) : ''
            }`}
            aria-current={active ? 'page' : undefined}
          >
            <NavIcon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
