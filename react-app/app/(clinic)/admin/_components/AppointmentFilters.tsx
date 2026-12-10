import Link from 'next/link';
import styles from './admin.module.css';

export type FilterTab = {
  key: string;
  label: string;
  count: number;
};

export default function AppointmentFilters({
  tabs,
  active,
  q,
  date,
}: {
  tabs: FilterTab[];
  active: string;
  q: string;
  date: string;
}) {
  const hrefFor = (tab: string) => {
    const params = new URLSearchParams();
    params.set('tab', tab);
    if (q) params.set('q', q);
    if (date) params.set('date', date);
    return `/admin/appointments?${params.toString()}`;
  };

  return (
    <div className={styles.filterBar}>
      <nav className={styles.filterTabs} aria-label="تصفية الحجوزات">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={hrefFor(tab.key)}
            className={`${styles.filterTab} ${
              active === tab.key ? styles.filterTabActive : ''
            }`}
            aria-current={active === tab.key ? 'page' : undefined}
          >
            {tab.label}
            <span className={styles.countBadge}>{tab.count}</span>
          </Link>
        ))}
      </nav>

      <form className={styles.searchForm} action="/admin/appointments" method="get">
        <input type="hidden" name="tab" value={active} />
        {date ? <input type="hidden" name="date" value={date} /> : null}
        <input
          className={styles.searchInput}
          name="q"
          defaultValue={q}
          placeholder="بحث بالاسم أو الهاتف أو المرجع"
          aria-label="بحث في الحجوزات"
        />
        <button type="submit" className={styles.searchButton}>
          بحث
        </button>
      </form>

      {date ? (
        <p className={styles.dateNote}>
          تاريخ مفلتر: <b dir="ltr">{date}</b>{' '}
          <Link href={hrefFor(active)}>إزالة التاريخ</Link>
        </p>
      ) : null}
    </div>
  );
}
