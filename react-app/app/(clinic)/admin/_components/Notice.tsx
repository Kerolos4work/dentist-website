import styles from './admin.module.css';

export default function Notice({
  children,
  tone = 'info',
}: {
  children: React.ReactNode;
  tone?: 'info' | 'error' | 'success';
}) {
  const toneClass =
    tone === 'error'
      ? styles.noticeError
      : tone === 'success'
        ? styles.noticeSuccess
        : '';

  return (
    <p className={`${styles.notice} ${toneClass}`} role="status" aria-live="polite">
      {children}
    </p>
  );
}
