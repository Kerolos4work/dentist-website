import styles from './admin.module.css';

export default function MetricTile({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'cyan' | 'red';
}) {
  const toneClass =
    tone === 'cyan'
      ? styles.metricCyan
      : tone === 'red'
        ? styles.metricRed
        : '';

  return (
    <div className={`${styles.metricTile} ${toneClass}`}>
      <span className={styles.metricLabel}>{label}</span>
      <b className={styles.metricValue} dir="ltr">
        {value}
      </b>
      {hint ? <small className={styles.metricHint}>{hint}</small> : null}
    </div>
  );
}
