'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getBrowserClient } from '@/lib/supabase/client';
import type { AppointmentStatus } from '@/lib/appointments/types';
import styles from './admin.module.css';

export default function AppointmentActions({
  id,
  mode,
  initialNote,
}: {
  id: string;
  mode: 'review' | 'arrival';
  initialNote?: string | null;
}) {
  const router = useRouter();
  const [note, setNote] = useState(initialNote ?? '');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function update(patch: {
    status?: AppointmentStatus;
    nurse_note?: string;
  }) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setStatus('');
    const { error } = await supabase.rpc('clinic_update_appointment', {
      p_appointment_id: id,
      p_patch: patch,
    });
    setStatus(error ? error.message : 'تم الحفظ.');
    setBusy(false);
    if (!error) router.refresh();
  }

  const buttons =
    mode === 'review'
      ? [
          { label: 'اعتماد', status: 'confirmed' as const, className: styles.actionPrimary },
          { label: 'رفض', status: 'declined' as const, className: styles.actionGhost },
        ]
      : [
          { label: 'تسجيل الوصول', status: 'arrived' as const, className: styles.actionPrimary },
          { label: 'إنهاء', status: 'completed' as const, className: styles.actionGhost },
        ];

  return (
    <div className={styles.actions}>
      {buttons.map((button) => (
        <button
          key={button.status}
          type="button"
          className={button.className}
          disabled={busy}
          onClick={() => void update({ status: button.status })}
        >
          {button.label}
        </button>
      ))}
      <input
        className={styles.noteField}
        value={note}
        maxLength={500}
        onChange={(event) => setNote(event.target.value)}
        placeholder="ملاحظة داخلية"
        aria-label="ملاحظة داخلية للممرضة"
      />
      <button
        type="button"
        className={styles.actionGhost}
        disabled={busy || !note}
        onClick={() => void update({ nurse_note: note })}
      >
        حفظ الملاحظة
      </button>
      {status ? <span className={styles.actionNote}>{status}</span> : null}
    </div>
  );
}
