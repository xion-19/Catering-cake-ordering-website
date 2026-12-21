// Supabase Edge Function: flutterwave-webhook
// Flutterwave calls this when a payment finishes. We NEVER trust the webhook body: we check the secret hash,
// then ask Flutterwave directly to verify the transaction, and only then mark the order as paid.
//
// Deploy WITHOUT JWT verification (Flutterwave does not send a Supabase token):  --no-verify-jwt
// Secrets: FLW_SECRET_KEY, FLW_SECRET_HASH (the "secret hash" you set in the Flutterwave webhook settings)
import { createClient } from 'npm:@supabase/supabase-js@2';

function secretKey(): string {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')['default']; if (k) return k; } catch { /* fall through */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secretHash = Deno.env.get('FLW_SECRET_HASH');
  const flwKey = Deno.env.get('FLW_SECRET_KEY');
  if (!secretHash || !flwKey) return new Response('Not configured', { status: 503 });
  if (!safeEqual(req.headers.get('verif-hash') ?? '', secretHash)) return new Response('Unauthorized', { status: 401 });

  const event = await req.json().catch(() => null);
  const data = event?.data;
  const txRef = String(data?.tx_ref ?? '');
  if (!data?.id || !txRef.includes('_') || (event?.event && event.event !== 'charge.completed')) {
    return new Response('ignored', { status: 200 });
  }
  const code = txRef.split('_')[0];

  // Ask Flutterwave to confirm the transaction. If this call fails we return 502 so Flutterwave retries later.
  const vr = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(String(data.id))}/verify`, {
    headers: { Authorization: `Bearer ${flwKey}` },
  });
  if (!vr.ok) { console.error('verify failed', vr.status); return new Response('verify failed', { status: 502 }); }
  const v = (await vr.json())?.data;

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } });
  const { data: order } = await admin.from('orders').select('id,total,payment_status').eq('code', code).maybeSingle();
  if (!order) return new Response('unknown order', { status: 200 });

  const genuine = v?.status === 'successful' && v?.currency === 'TZS' && v?.tx_ref === txRef && Number(v?.amount) >= Number(order.total);
  if (!genuine) { console.warn('payment not accepted', code, v?.status, v?.currency, v?.amount, order.total); return new Response('not accepted', { status: 200 }); }

  if (order.payment_status === 'pending_payment') {
    const { error } = await admin.from('orders')
      .update({ payment_status: 'paid', payment_ref: String(v.id), paid_at: new Date().toISOString() })
      .eq('id', order.id);
    if (error) { console.error('update failed', error); return new Response('update failed', { status: 500 }); }
  }
  return new Response('ok', { status: 200 });
});
