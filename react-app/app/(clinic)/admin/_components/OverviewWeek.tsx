import styles from './admin.module.css';

type Day = { iso: string; label: string; count: number };

export default function OverviewWeek({ days }: { days: Day[] }) {
  const max = Math.max(1, ...days.map((day) => day.count));

  return (
    <div className={styles.weekGrid}>
      {days.map((day) => (
        <div className={styles.weekDay} key={day.iso}>
          <div className={styles.weekTrack}>
            <div
              className={styles.weekBar}
              style={{ height: `${Math.max(4, (day.count / max) * 100)}%` }}
            />
          </div>
          <b>{day.count}</b>
          <span>{day.label}</span>
          <small dir="ltr">{day.iso.slice(5)}</small>
        </div>
      ))}
    </div>
  );
}
