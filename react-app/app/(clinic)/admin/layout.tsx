import { getSessionContext } from '@/lib/appointments/data';
import type { Role } from '@/lib/appointments/types';
import AdminShell from './_components/AdminShell';
import StaffGate from './_components/StaffGate';

const clinicRoles: Role[] = ['nurse', 'doctor', 'admin'];

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSessionContext();
  const role = session.profile?.role ?? 'patient';

  if (!session.userId || !clinicRoles.includes(role)) {
    return <StaffGate />;
  }

  return (
    <AdminShell role={role} email={session.email}>
      {children}
    </AdminShell>
  );
}
