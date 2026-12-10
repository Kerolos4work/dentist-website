'use client';

import styles from './_components/admin.module.css';
import shell from './_components/shell.module.css';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className={shell.content}>
      <div className={styles.emptyState}>
        <p className={styles.emptyTitle}>تعذّر تحميل لوحة العيادة</p>
        <p className={styles.emptyHint}>
          {error.message || 'حدث خطأ غير متوقع. حاول مرة أخرى.'}
        </p>
        <button type="button" className={styles.retryButton} onClick={reset}>
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}
