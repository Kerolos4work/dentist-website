// Supabase Edge Function: create-booking
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PAYMOB_API_KEY,
// PAYMOB_INTEGRATION_ID, FAWRY_MERCHANT_CODE, FAWRY_SECRET_KEY, SITE_URL.
//
// Patients book with a verified account. The client never sends a price or a
// patient id; the fee is fixed in the database at 300 EGP.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = 'authorization, x-client-info, apikey, content-type';

function allowedOrigins(): string[] {
  // Production can set a comma-separated ALLOWED_ORIGINS list. SITE_URL is a
  // convenient single-origin fallback; local development uses localhost.
  const raw =
    Deno.env.get('ALLOWED_ORIGINS') ??
    Deno.env.get('SITE_URL') ??
    'http://localhost:3000';

  return raw
    .split(',')
    .map((value) => value.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function withCors(request: Request, response: Response): Response {
  const origin = request.headers.get('Origin')?.replace(/\/$/, '') ?? '';
  const origins = allowedOrigins();
  const allowOrigin = origins.includes(origin)
    ? origin
    : (origins[0] ?? 'http://localhost:3000');
  const headers = new Headers(response.headers);

  headers.set('Access-Control-Allow-Origin', allowOrigin);
  headers.set('Access-Control-Allow-Headers', corsHeaders);
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  headers.set('Vary', 'Origin');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const serviceIds = new Set([
  'general-checkup',
  'full-arch',
  'veneers-and-smile-design',
  'implants',
  'root-canal',
  'orthodontics',
  'periodontics',
  'pediatric',
  'prosthodontics',
]);

type Provider = 'paymob' | 'fawry';

type BookingBody = {
  fullName?: unknown;
  phone?: unknown;
  email?: unknown;
  serviceId?: unknown;
  date?: unknown;
  time?: unknown;
  note?: unknown;
  provider?: unknown;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function bookingError(message: string) {
  if (message.includes('Session is full')) {
    return 'الجلسة مكتملة. اختر جلسة أخرى.';
  }
  if (message.includes('Session is not available')) {
    return 'هذا اليوم أو هذه الجلسة غير متاحين للحجز.';
  }
  if (message.includes('Slot is taken')) {
    return 'تم حجز هذا الوقت للتو. اختر وقتًا آخر.';
  }
  if (message.includes('Time is outside working hours')) {
    return 'الوقت خارج أوقات عمل العيادة.';
  }
  if (message.includes('You already have an appointment on this day')) {
    return 'لديك حجز بالفعل في هذا اليوم.';
  }
  if (message.includes('Date is in the past')) {
    return 'لا يمكن حجز موعد في تاريخ سابق.';
  }
  if (message.includes('Unknown service')) {
    return 'التخصص غير معروف.';
  }
  if (message.includes('Invalid patient name')) {
    return 'الاسم غير صالح.';
  }
  if (message.includes('Invalid phone')) {
    return 'رقم الهاتف غير صالح.';
  }
  if (message.includes('Invalid email')) {
    return 'البريد الإلكتروني غير صالح.';
  }
  if (message.includes('Clinic settings are missing')) {
    return 'إعدادات العيادة غير متاحة حاليًا.';
  }
  return 'تعذّر إتمام الحجز. حاول لاحقًا.';
}

function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value
    .trim()
    .replace(/[\u0660-\u0669]/g, (digit) =>
      String(digit.charCodeAt(0) - 0x0660)
    )
    .replace(/[\u06F0-\u06F9]/g, (digit) =>
      String(digit.charCodeAt(0) - 0x06F0)
    );
  const digits = normalized.replace(/\D/g, '');

  if (digits.length === 11 && digits.startsWith('0')) {
    return `+20${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return `+20${digits.slice(1)}`;
  }
  if (digits.length === 9 && !digits.startsWith('0')) {
    return `+20${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('20')) {
    return `+${digits}`;
  }
  if (digits.length === 14 && digits.startsWith('0020')) {
    return `+${digits.slice(2)}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function paymobSession(
  amountCents: number,
  merchantRef: string,
  guest: { name: string; phone: string; email: string }
) {
  const key = Deno.env.get('PAYMOB_API_KEY');
  const integration = Deno.env.get('PAYMOB_INTEGRATION_ID');
  if (!key || !integration) {
    throw new Error('Paymob is not configured on the server.');
  }

  const auth = await fetch('https://accept.paymob.com/api/auth/tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: key }),
  }).then((response) => response.json());

  const order = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      auth_token: auth.token,
      delivery_needed: false,
      amount_cents: amountCents,
      currency: 'EGP',
      merchant_order_id: merchantRef,
      items: [],
    }),
  }).then((response) => response.json());

  const nameParts = guest.name.split(/\s+/);
  const paymentKey = await fetch(
    'https://accept.paymob.com/api/acceptance/payment_keys',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: auth.token,
        amount_cents: amountCents,
        expiration: 3600,
        order_id: order.id,
        billing_data: {
          apartment: 'NA',
          email: guest.email || 'patient@clinic.local',
          first_name: nameParts[0] || 'Patient',
          last_name: nameParts.slice(1).join(' ') || 'Clinic',
          phone_number: guest.phone.replace(/\D/g, '') || '01000000000',
          city: 'Cairo',
          country: 'EG',
          street: 'NA',
          building: 'NA',
          postal_code: 'NA',
        },
        currency: 'EGP',
        integration_id: Number(integration),
      }),
    }
  ).then((response) => response.json());

  return {
    redirectUrl: `https://accept.paymob.com/api/acceptance/iframe/${paymentKey.token}`,
    reference: String(order.id),
  };
}

async function fawrySession(
  amount: number,
  merchantRef: string,
  guest: { name: string; phone: string; email: string }
) {
  const merchantCode = Deno.env.get('FAWRY_MERCHANT_CODE');
  const secret = Deno.env.get('FAWRY_SECRET_KEY');
  const siteUrl = Deno.env.get('SITE_URL') ?? '';
  if (!merchantCode || !secret) {
    throw new Error('Fawry is not configured on the server.');
  }

  // Confirm the exact signature string against the Fawry merchant dashboard
  // before enabling this provider in production.
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBytes = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`${merchantCode}${merchantRef}${amount}EGP${secret}`)
  );
  const signature = Array.from(new Uint8Array(signatureBytes))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  const response = await fetch(
    'https://www.fawry.io/api/merchant-online-v2/createCharge',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantCode,
        merchantRefNumber: merchantRef,
        amount,
        currencyCode: 'EGP',
        customerName: guest.name,
        customerMobile: guest.phone.replace(/\D/g, '') || '01000000000',
        customerEmail: guest.email || 'patient@clinic.local',
        customerProfileId: merchantRef,
        paymentMethod: 'CARD',
        paymentExpiryDate: Date.now() + 15 * 60 * 1000,
        chargeItems: [
          {
            itemId: 'exam',
            description: 'Kashf',
            amount,
          },
        ],
        returnUrl: `${siteUrl}/my-appointments`,
        signature,
      }),
    }
  ).then((result) => result.json());

  return {
    redirectUrl: response.redirectUrl as string,
    reference: merchantRef,
  };
}

async function handleBookingRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok');
  }
  if (req.method !== 'POST') {
    return json({ error: 'طلب غير صالح.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    return json({ error: 'إعدادات الخادم غير مكتملة.' }, 500);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  // supabase-js sends the signed-in patient's access token automatically.
  // Every appointment must belong to a verified patient account; guest
  // creation is disabled. The patient id comes only from this verified token.
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'يجب تسجيل الدخول بـ Google لحجز موعد.' }, 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return json({ error: 'يجب تسجيل الدخول بـ Google لحجز موعد.' }, 401);
  }

  const { data: patient, error: patientAuthError } =
    await admin.auth.getUser(token);
  if (patientAuthError || !patient.user) {
    return json(
      { error: 'انتهت جلسة الدخول. سجّل الدخول مرة أخرى.' },
      401
    );
  }
  // The application offers Google sign-in. Do not let an unrelated verified
  // account provider silently create clinic appointments through this endpoint.
  const appMetadata = patient.user.app_metadata ?? {};
  const authProvider = appMetadata.provider;
  const identities = patient.user.identities ?? [];
  const hasGoogleIdentity =
    authProvider === 'google' ||
    identities.some((identity) => identity.provider === 'google');
  if (!hasGoogleIdentity) {
    return json({ error: 'يجب تسجيل الدخول بـ Google لحجز موعد.' }, 403);
  }

  const patientId = patient.user.id;

  // Bound attempts per verified patient in addition to database session quotas.
  const { data: rateAllowed, error: rateLimitError } = await admin.rpc(
    'consume_appointment_rate_limit',
    {
      p_key: `patient:${patientId}`,
      p_limit: 30,
      p_window_seconds: 600,
    }
  );
  if (rateLimitError) {
    return json({ error: 'إعدادات الخادم غير مكتملة.' }, 500);
  }
  if (!rateAllowed) {
    return json(
      { error: 'طلبات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.' },
      429
    );
  }

  let body: BookingBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const fullName = cleanText(body.fullName, 80);
  const phone = normalizePhone(body.phone);
  const email = cleanText(body.email, 320).toLowerCase();
  // The specialty is optional in the UI; an empty choice is a general check-up.
  const serviceId = cleanText(body.serviceId, 64) || 'general-checkup';
  const date = cleanText(body.date, 10);
  const time = cleanText(body.time, 5);
  const note = cleanText(body.note, 500);

  if (fullName.length < 2) {
    return json({ error: 'الاسم غير صالح.' }, 400);
  }
  if (!phone) {
    return json({ error: 'رقم الهاتف غير صالح.' }, 400);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'البريد الإلكتروني غير صالح.' }, 400);
  }
  if (!serviceIds.has(serviceId)) {
    return json({ error: 'التخصص غير معروف.' }, 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return json({ error: 'اليوم والوقت غير صالحين.' }, 400);
  }

  const { data: settings } = await admin
    .from('doctor_settings')
    .select('*')
    .eq('id', 'clinic')
    .maybeSingle();
  if (!settings) {
    return json({ error: 'إعدادات العيادة غير متاحة حاليًا.' }, 500);
  }

  const needsPayment = settings.approval_mode === 'auto_after_payment';
  let provider: Provider | null = null;
  if (needsPayment) {
    if (body.provider !== 'paymob' && body.provider !== 'fawry') {
      return json({ error: 'اختر وسيلة الدفع.' }, 400);
    }
    if (
      (body.provider === 'paymob' && !settings.paymob_enabled) ||
      (body.provider === 'fawry' && !settings.fawry_enabled)
    ) {
      return json({ error: 'وسيلة الدفع غير متاحة حاليًا.' }, 400);
    }
    provider = body.provider;
  }

  const merchantRef = crypto.randomUUID();
  // The RPC locks the date, verifies the chosen session, assigns the first free
  // queue place and inserts in one transaction. p_time is the session start,
  // never a patient-picked exact slot.
  const { data: appointment, error: bookingErrorResponse } = await admin.rpc(
    'create_guest_appointment',
    {
      p_full_name: fullName,
      p_phone: phone,
      p_email: email || null,
      p_service_id: serviceId,
      p_date: date,
      p_time: time,
      p_note: note,
      p_needs_payment: needsPayment,
      p_provider: provider,
      p_payment_reference: merchantRef,
    }
  );

  if (bookingErrorResponse || !appointment?.length) {
    const detail = bookingErrorResponse?.message ?? 'Booking failed.';
    const conflict =
      detail.includes('Session is full') ||
      detail.includes('Session is not available') ||
      detail.includes('Slot is taken') ||
      detail.includes('Time is outside working hours') ||
      detail.includes('You already have an appointment on this day');
    return json({ error: bookingError(detail) }, conflict ? 409 : 400);
  }

  const booked = appointment[0];
  const booking = {
    appointmentId: booked.out_id,
    bookingReference: booked.out_booking_reference,
    status: booked.out_status,
    paymentStatus: booked.out_payment_status,
    queueNumber: booked.out_queue_number,
    expectedWaitMinutes: booked.out_expected_wait_minutes,
    doctorArrivalTime: booked.out_doctor_arrival_time,
  };

  // The user ID came from a verified access token, never from the request body.
  if (patientId) {
    const { error: linkError } = await admin
      .from('appointments')
      .update({ patient_id: patientId })
      .eq('id', booked.out_id)
      .is('patient_id', null);

    if (linkError) {
      await admin
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', booked.out_id);
      return json(
        { error: 'تعذّر حفظ الحجز في حسابك. حاول لاحقًا.' },
        500
      );
    }
  }

  if (!needsPayment) {
    return json(booking);
  }

  const guest = { name: fullName, phone, email };
  try {
    const session =
      provider === 'paymob'
        ? await paymobSession(30000, merchantRef, guest)
        : await fawrySession(300, merchantRef, guest);
    return json({
      ...booking,
      redirectUrl: session.redirectUrl,
      paymentReference: session.reference,
    });
  } catch (error) {
    // Never leave a paid-looking hold when the gateway could not start.
    await admin
      .from('appointments')
      .update({ status: 'cancelled', payment_status: 'failed' })
      .eq('id', booked.out_id);
    return json(
      {
        ...booking,
        status: 'cancelled',
        paymentStatus: 'failed',
        error: 'تعذّر بدء الدفع. حاول لاحقًا.',
      },
      502
    );
  }
}

Deno.serve(async (req) => {
  const response = await handleBookingRequest(req);
  return withCors(req, response);
});
