'use client';

import { useRouter } from 'next/navigation';
import { getBrowserClient } from '@/lib/supabase/client';
import NavIcon from './NavIcon';
import styles from './shell.module.css';

export default function SignOutButton() {
  const router = useRouter();

  async function signOut() {
    const supabase = getBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace('/admin');
    router.refresh();
  }

  return (
    <button
      type="button"
      className={styles.signOut}
      onClick={() => void signOut()}
      aria-label="تسجيل الخروج"
    >
      <NavIcon name="signout" />
      <span>خروج</span>
    </button>
  );
}
