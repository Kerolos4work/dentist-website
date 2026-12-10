import styles from './_components/admin.module.css';
import shell from './_components/shell.module.css';

export default function AdminLoading() {
  return (
    <div className={shell.content}>
      <div className={styles.skeletonHeader}>
        <span className={styles.skeletonLine} />
        <span className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
      </div>
      <div className={styles.metricGrid}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={styles.skeletonCard}>
            <span className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
            <span className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
          </div>
        ))}
      </div>
      <div className={styles.skeletonCard}>
        <span className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
        <span className={styles.skeletonLine} />
        <span className={styles.skeletonLine} />
      </div>
    </div>
  );
}
