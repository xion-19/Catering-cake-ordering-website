// Supabase Edge Function: create-payment
// Starts a Flutterwave payment for an order that is waiting for payment.
//  - method "card":   returns a link to Flutterwave's secure hosted checkout (we never see card numbers)
//  - method "mobile": sends a Tanzania mobile money prompt to the customer's phone
// The amount ALWAYS comes from the order row in the database (priced by place_order), never from the browser.
//
// Secrets (Supabase > Edge Functions > Secrets):  FLW_SECRET_KEY, SITE_URL, optional FLW_SPLIT_SUBACCOUNT_ID
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function secretKey(): string {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')['default']; if (k) return k; } catch { /* fall through */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

// Flutterwave's Tanzania mobile money network names: Airtel, Tigo, Halopesa, Vodafone (= M-Pesa)
function networkName(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('m-pesa') || l.includes('vodacom') || l.includes('vodafone')) return 'Vodafone';
  if (l.includes('tigo') || l.includes('mixx') || l.includes('yas')) return 'Tigo';
  if (l.includes('airtel')) return 'Airtel';
  if (l.includes('halo')) return 'Halopesa';
  return '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const flwKey = Deno.env.get('FLW_SECRET_KEY');
    if (!flwKey) return json({ error: 'Online payments are not switched on yet.' }, 503);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } });
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: u, error: ue } = await admin.auth.getUser(jwt);
    if (ue || !u?.user) return json({ error: 'Please sign in again.' }, 401);

    const body = await req.json().catch(() => ({}));
    const code = String(body.code ?? '');
    const method = String(body.method ?? '');

    const { data: order } = await admin.from('orders').select('*').eq('code', code).eq('user_id', u.user.id).maybeSingle();
    if (!order) return json({ error: 'Order not found.' }, 404);
    if (order.payment_status !== 'pending_payment') return json({ error: 'This order does not need payment.' }, 409);

    const contact = order.contact ?? {};
    const txRef = `${order.code}_${Date.now()}`;          // the webhook reads the order code from before the underscore
    const site = (Deno.env.get('SITE_URL') ?? req.headers.get('origin') ?? '').replace(/\/$/, '');
    const flw = (path: string, payload: unknown) =>
      fetch(`https://api.flutterwave.com/v3${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${flwKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

    if (method === 'card') {
      const payload: Record<string, unknown> = {
        tx_ref: txRef, amount: order.total, currency: 'TZS',
        redirect_url: `${site}/dashboard.html`,
        payment_options: 'card',
        customer: { email: contact.email, name: contact.name, phonenumber: contact.phone },
        customizations: { title: "Tima's BAKES", description: `Order ${order.code}` },
        meta: { order_code: order.code },
      };
      const splitId = Deno.env.get('FLW_SPLIT_SUBACCOUNT_ID');   // optional revenue split (off unless you set it)
      if (splitId) payload.subaccounts = [{ id: splitId }];
      const r = await flw('/payments', payload);
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.status !== 'success' || !j.data?.link) {
        console.error('Flutterwave /payments failed', r.status, JSON.stringify(j));
        return json({ error: j.message ?? 'Could not start the card payment.' }, 502);
      }
      await admin.from('orders').update({ payment_ref: txRef }).eq('id', order.id);
      return json({ link: j.data.link });
    }

    if (method === 'mobile') {
      const digits = String(body.phone ?? '').replace(/\D/g, '');
      const local = digits.startsWith('255') ? '0' + digits.slice(3) : digits.startsWith('0') ? digits : '0' + digits;
      const network = networkName(String(body.network ?? ''));
      if (local.length < 10 || !network) return json({ error: 'Please enter a valid mobile money number and network.' }, 400);
      const payload: Record<string, unknown> = {
        tx_ref: txRef, amount: order.total, currency: 'TZS',
        email: contact.email, phone_number: local, fullname: contact.name, network,
        meta: { order_code: order.code },
      };
      const splitId = Deno.env.get('FLW_SPLIT_SUBACCOUNT_ID');
      if (splitId) payload.subaccounts = [{ id: splitId }];
      const r = await flw('/charges?type=mobile_money_tanzania', payload);
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.status !== 'success') {
        console.error('Flutterwave mobile money charge failed', r.status, JSON.stringify(j));
        return json({ error: j.message ?? 'Could not send the payment request to your phone.' }, 502);
      }
      await admin.from('orders').update({ payment_ref: txRef }).eq('id', order.id);
      return json({ status: 'pending', tx_ref: txRef });
    }

    return json({ error: 'Unknown payment method.' }, 400);
  } catch (e) {
    console.error('create-payment error', e);
    return json({ error: 'Something went wrong starting the payment.' }, 500);
  }
});
