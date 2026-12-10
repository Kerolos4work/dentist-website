import styles from './clinic.module.css';

// The clinic dashboard is deliberately outside the public (booking) group so
// it does not inherit the patient-facing header and footer.
export default function ClinicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className={styles.shell}>{children}</div>;
}
