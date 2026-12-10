'use client';

import { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import GoogleSignInButton from '../../../(booking)/GoogleSignInButton';
import styles from './admin.module.css';

// Layouts do not receive searchParams, so the auth error and the post-login
// destination are read in this client component.
function StaffGateContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const next = pathname.startsWith('/admin') ? pathname : '/admin';

  return (
    <main id="main" className={styles.gate}>
      <div className={styles.gateInner}>
        <p className={styles.kicker}>CLINIC / STAFF</p>
        <h1 className={styles.gateTitle}>لوحة العيادة</h1>
        <p className={styles.gateLead}>
          سجّل الدخول بـ Google للوصول إلى لوحة العيادة.
        </p>
        <div className={styles.gateCard}>
          {error === 'forbidden' ? (
            <p className={styles.gateError}>
              هذا الحساب لا يملك صلاحية دخول لوحة الموظفين.
            </p>
          ) : null}
          {error === 'auth' ? (
            <p className={styles.gateError}>
              تعذّر إتمام الدخول. حاول مرة أخرى.
            </p>
          ) : null}
          <GoogleSignInButton
            audience="staff"
            next={next}
            label="Google Workspace"
          />
        </div>
      </div>
    </main>
  );
}

export default function StaffGate() {
  return (
    <Suspense
      fallback={
        <main className={styles.gate}>
          <div className={styles.gateInner}>
            <p className={styles.kicker}>CLINIC / STAFF</p>
            <h1 className={styles.gateTitle}>لوحة العيادة</h1>
          </div>
        </main>
      }
    >
      <StaffGateContent />
    </Suspense>
  );
}
