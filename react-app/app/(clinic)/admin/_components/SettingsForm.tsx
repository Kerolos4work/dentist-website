'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getBrowserClient } from '@/lib/supabase/client';
import type {
  ApprovalMode,
  DoctorSession,
  DoctorSettings,
} from '@/lib/appointments/types';
import styles from './schedule.module.css';

type Props = {
  settings: DoctorSettings | null;
  sessions: DoctorSession[];
  closedDates: string[];
};

type PolicyForm = {
  slot_minutes: number;
  hold_minutes: number;
  cancel_hours_before: number;
  approval_mode: ApprovalMode;
  paymob_enabled: boolean;
  fawry_enabled: boolean;
};

type Note = { message: string; error: boolean };

const dayLabels = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const fallbackSettings: DoctorSettings = {
  id: 'clinic',
  approval_mode: 'payment_or_nurse',
  paymob_enabled: false,
  fawry_enabled: false,
  open_days: [],
  work_start: null,
  work_end: null,
  slot_minutes: 30,
  hold_minutes: 15,
  cancel_hours_before: 0,
  timezone: 'Africa/Cairo',
};

const approvalLabels: Record<ApprovalMode, string> = {
  payment_or_nurse: 'تأكيد من الممرضة أو الدفع الموثّق',
  auto_after_payment: 'تأكيد بعد الدفع الإلكتروني',
};

function intInRange(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function trimTime(value: string | null) {
  return value?.slice(0, 5) || null;
}

function sessionPayload(sessions: DoctorSession[]) {
  return sessions.map((session) => ({
    scope: session.scope,
    scope_key: session.scope === 'default' ? null : (session.scope_key ?? null),
    start_time: session.start_time.slice(0, 5),
    end_time: session.end_time.slice(0, 5),
    patient_limit: session.patient_limit,
  }));
}

function friendlyError(message: string) {
  if (message.includes('Sessions cannot overlap')) {
    return 'لا يمكن تداخل الجلسات. راجع الجدول أولًا.';
  }
  if (message.includes('Patient limit exceeds')) {
    return 'عدد المرضى يتجاوز عدد المواعيد بعد تغيير طول الموعد. عدّل الجدول أولًا.';
  }
  if (message.includes('Slot length is too long')) {
    return 'طول الموعد أكبر من سعة إحدى الجلسات. راجع الجدول.';
  }
  if (message.includes('Not allowed')) {
    return 'صلاحياتك لا تسمح بحفظ إعدادات العيادة.';
  }
  return 'تعذّر حفظ الإعدادات. تحقق من الاتصال والصلاحيات ثم حاول مجددًا.';
}

function numberPatch(value: string) {
  return value === '' ? 0 : Number(value);
}

export default function SettingsForm({ settings, sessions, closedDates }: Props) {
  const router = useRouter();
  const current = settings ?? fallbackSettings;
  const initialForm: PolicyForm = {
    slot_minutes: current.slot_minutes,
    hold_minutes: current.hold_minutes,
    cancel_hours_before: current.cancel_hours_before,
    approval_mode: current.approval_mode,
    paymob_enabled: current.paymob_enabled,
    fawry_enabled: current.fawry_enabled,
  };

  const [form, setForm] = useState<PolicyForm>(initialForm);
  const [baseline, setBaseline] = useState<PolicyForm>(initialForm);
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);

  const weekdayCount = sessions.filter((session) => session.scope === 'weekday').length;
  const dateCount = sessions.filter((session) => session.scope === 'date').length;
  const defaultCount = sessions.filter((session) => session.scope === 'default').length;

  function patch<K extends keyof PolicyForm>(key: K, value: PolicyForm[K]) {
    setForm((currentForm) => ({ ...currentForm, [key]: value }));
    setNote(null);
  }

  function showProblem(message: string, target?: string) {
    setNote({ message, error: true });
    if (target) {
      const field = document.getElementById(target);
      field?.scrollIntoView({ behavior: 'instant', block: 'start' });
      field?.focus({ preventScroll: true });
    }
  }

  function validate(): { message: string; target?: string } | null {
    if (!intInRange(form.slot_minutes, 5, 180)) {
      return { message: 'طول الموعد يجب أن يكون عددًا صحيحًا بين 5 و180 دقيقة.', target: 'slot-minutes' };
    }
    if (!intInRange(form.hold_minutes, 1, 120)) {
      return { message: 'انتظار الدفع يجب أن يكون عددًا صحيحًا بين 1 و120 دقيقة.', target: 'hold-minutes' };
    }
    if (!intInRange(form.cancel_hours_before, 0, 168)) {
      return { message: 'الإلغاء قبل يجب أن يكون عددًا صحيحًا بين 0 و168 ساعة.', target: 'cancel-hours' };
    }
    if (
      form.approval_mode === 'auto_after_payment' &&
      !form.paymob_enabled &&
      !form.fawry_enabled
    ) {
      return {
        message: 'فعّل باي موب أو فوري عند اختيار التأكيد بعد الدفع الإلكتروني.',
        target: 'approval-card',
      };
    }
    return null;
  }

  async function save() {
    const supabase = getBrowserClient();
    if (!supabase) {
      showProblem('الاتصال بقاعدة البيانات غير مهيأ على هذا الجهاز. راجع متغيرات البيئة.');
      return;
    }

    const problem = validate();
    if (problem) {
      showProblem(problem.message, problem.target);
      return;
    }

    setBusy(true);
    setNote(null);

    const { error } = await supabase.rpc('save_clinic_settings', {
      p_settings: {
        approval_mode: form.approval_mode,
        paymob_enabled: form.paymob_enabled,
        fawry_enabled: form.fawry_enabled,
        open_days: current.open_days,
        work_start: trimTime(current.work_start),
        work_end: trimTime(current.work_end),
        slot_minutes: form.slot_minutes,
        hold_minutes: form.hold_minutes,
        cancel_hours_before: form.cancel_hours_before,
        timezone: current.timezone || 'Africa/Cairo',
      },
      p_sessions: sessionPayload(sessions),
      p_closed_dates: closedDates.map((date) => ({ date })),
    });

    setBusy(false);
    if (error) {
      showProblem(friendlyError(error.message));
      return;
    }

    const savedForm = { ...form };
    setBaseline(savedForm);
    setForm(savedForm);
    setNote({ message: 'تم حفظ سياسات الحجز في قاعدة البيانات.', error: false });
    router.refresh();
  }

  return (
    <div className={styles.shell}>
      {note ? (
        <p className={`${styles.status} ${note.error ? styles.statusError : ''}`} role="status" aria-live="polite">
          {note.message}
        </p>
      ) : null}

      <section className={styles.panel} aria-labelledby="schedule-summary-title">
        <div className={styles.panelHead}>
          <div>
            <p className={styles.panelLabel}>الجدول الحالي</p>
            <h3 id="schedule-summary-title">جلسات الطبيب</h3>
          </div>
          <Link href="/admin/schedule" className={styles.textLink}>
            تعديل الجدول ←
          </Link>
        </div>

        <div className={styles.summaryBar} aria-live="polite">
          <span>
            <small>أيام مفتوحة</small>
            <b>{current.open_days.length}</b>
          </span>
          <span>
            <small>جلسات الجدول الافتراضي</small>
            <b>{defaultCount}</b>
          </span>
          <span>
            <small>استثناءات أيام</small>
            <b>{weekdayCount}</b>
          </span>
          <span>
            <small>استثناءات تواريخ</small>
            <b>{dateCount}</b>
          </span>
          <span>
            <small>أيام مغلقة</small>
            <b>{closedDates.length}</b>
          </span>
        </div>

        {current.open_days.length ? (
          <p className={styles.approvalNote} style={{ marginTop: 12 }}>
            الأيام المفتوحة: {current.open_days.map((day) => dayLabels[day]).join('، ')}
          </p>
        ) : null}
      </section>

      <section className={styles.section} aria-labelledby="policies-title">
        <div className={styles.panelHead}>
          <div>
            <p className={styles.panelLabel}>الخطوة / السياسات</p>
            <h3 id="policies-title">سياسات الحجز</h3>
          </div>
          <p>تحدد هذه القيم المدة والسعة والإلغاء وطريقة التأكيد. الحفظ لا يغيّر الجلسات أو الأيام المغلقة.</p>
        </div>

        <div className={styles.policyGrid}>
          <label className={styles.policyCard}>
            <span>طول الموعد</span>
            <input
              id="slot-minutes"
              type="number"
              min={5}
              max={180}
              step={1}
              value={form.slot_minutes}
              onChange={(event) => patch('slot_minutes', numberPatch(event.target.value))}
            />
            <small>دقيقة لكل موعد</small>
          </label>
          <label className={styles.policyCard}>
            <span>انتظار الدفع</span>
            <input
              id="hold-minutes"
              type="number"
              min={1}
              max={120}
              step={1}
              value={form.hold_minutes}
              onChange={(event) => patch('hold_minutes', numberPatch(event.target.value))}
            />
            <small>دقيقة قبل تحرير الحجز</small>
          </label>
          <label className={styles.policyCard}>
            <span>الإلغاء قبل</span>
            <input
              id="cancel-hours"
              type="number"
              min={0}
              max={168}
              step={1}
              value={form.cancel_hours_before}
              onChange={(event) => patch('cancel_hours_before', numberPatch(event.target.value))}
            />
            <small>ساعة من موعد الحجز</small>
          </label>
        </div>

        <div className={styles.approvalCard} id="approval-card" tabIndex={-1}>
          <p className={styles.panelLabel}>طريقة التأكيد</p>
          <div className={styles.approval} role="group" aria-label="طريقة التأكيد">
            <button
              type="button"
              className={form.approval_mode === 'payment_or_nurse' ? styles.approvalActive : ''}
              aria-pressed={form.approval_mode === 'payment_or_nurse'}
              onClick={() => patch('approval_mode', 'payment_or_nurse')}
            >
              {approvalLabels.payment_or_nurse}
            </button>
            <button
              type="button"
              className={form.approval_mode === 'auto_after_payment' ? styles.approvalActive : ''}
              aria-pressed={form.approval_mode === 'auto_after_payment'}
              onClick={() => patch('approval_mode', 'auto_after_payment')}
            >
              {approvalLabels.auto_after_payment}
            </button>
          </div>

          <div className={styles.providerToggles}>
            <span>مزودو الدفع</span>
            <div className={styles.providerButtons}>
              <button
                id="provider-paymob"
                type="button"
                className={form.paymob_enabled ? styles.approvalActive : ''}
                aria-pressed={form.paymob_enabled}
                onClick={() => patch('paymob_enabled', !form.paymob_enabled)}
              >
                باي موب {form.paymob_enabled ? 'مفعّل' : 'متوقف'}
              </button>
              <button
                id="provider-fawry"
                type="button"
                className={form.fawry_enabled ? styles.approvalActive : ''}
                aria-pressed={form.fawry_enabled}
                onClick={() => patch('fawry_enabled', !form.fawry_enabled)}
              >
                فوري {form.fawry_enabled ? 'مفعّل' : 'متوقف'}
              </button>
            </div>
          </div>

          <p className={styles.approvalNote}>
            التأكيد النهائي يظل مرتبطًا بدفع موثّق أو بإجراء من الممرضة — لا يُمنح تلقائيًا بمجرّد الطلب.
            المزودون لا يعملون إلا بعد إعداد credentials وwebhook موثّق في الخادم.
          </p>
        </div>
      </section>

      <div className={styles.footer}>
        <span>يُحفظ ما سبق في عملية واحدة؛ الجلسات والأيام المغلقة تُعاد كما هي.</span>
        <div className={styles.footerActions}>
          <button type="button" className={styles.saveButton} disabled={busy} onClick={() => void save()}>
            {busy ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}
          </button>
          <button type="button" className={styles.resetButton} disabled={busy} onClick={() => { setForm({...baseline}); setNote(null); }}>
            استعادة المحفوظ
          </button>
        </div>
      </div>
    </div>
  );
}
