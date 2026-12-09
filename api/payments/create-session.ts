import crypto from 'node:crypto';
import { signCheckoutSession, signPaymentToken } from './_signing';

const ALLOWED_METHODS = new Set(['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard']);

interface ServerlessReq {
  method?: string;
  body?: Record<string, unknown>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = req.body || {};
    const itemId = String(body.itemId || '').trim();
    const itemTitle = String(body.itemTitle || '').trim().slice(0, 180);
    const amount = Number(body.amount);
    const customerName = String(body.customerName || '').trim().slice(0, 120);
    const customerEmail = String(body.customerEmail || '').trim().toLowerCase().slice(0, 200);
    const customerPhone = String(body.customerPhone || '01700000000').trim().slice(0, 40);
    const method = String(body.method || 'bKash').trim();

    if (!itemId || !/^[a-zA-Z0-9_-]{1,128}$/.test(itemId)) {
      res.status(400).json({ error: 'অবৈধ প্রোডাক্ট আইডি।' });
      return;
    }
    if (!itemTitle || !Number.isFinite(amount) || amount < 0 || amount > 1000000) {
      res.status(400).json({ error: 'পেমেন্টের পরিমাণ সঠিক নয়।' });
      return;
    }
    if (!customerName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: 'সঠিক নাম এবং ইমেইল দিন।' });
      return;
    }
    if (!ALLOWED_METHODS.has(method)) {
      res.status(400).json({ error: 'অসমর্থিত পেমেন্ট মাধ্যম।' });
      return;
    }

    const roundedAmount = Math.round(amount);
    const tranId = `LB${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    if (roundedAmount === 0) {
      const paymentToken = signPaymentToken('LB', tranId, itemId, 0, customerEmail);
      res.status(200).json({
        mode: 'instant_free',
        verified: true,
        tranId,
        paymentToken,
        amount: 0,
        method,
        paidAt: Date.now(),
      });
      return;
    }

    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWD;
    const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';

    if (storeId && storePasswd) {
      const hostHeader = Array.isArray(req.headers?.host) ? req.headers?.host[0] : req.headers?.host;
      const protoHeader = Array.isArray(req.headers?.['x-forwarded-proto'])
        ? req.headers?.['x-forwarded-proto'][0]
        : req.headers?.['x-forwarded-proto'];
      const baseUrl = process.env.APP_URL || `${protoHeader || 'https'}://${hostHeader || 'localhost:3000'}`;
      const endpoint = isSandbox
        ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
        : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

      const params = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePasswd,
        total_amount: String(roundedAmount),
        currency: 'BDT',
        tran_id: tranId,
        success_url: `${baseUrl}/thank-you?orderId=${encodeURIComponent(tranId)}&itemId=${encodeURIComponent(itemId)}&amount=${encodeURIComponent(String(roundedAmount))}&method=SSLCommerz&mode=online`,
        fail_url: `${baseUrl}/dashboard?payment=fail`,
        cancel_url: `${baseUrl}/dashboard?payment=cancel`,
        cus_name: customerName,
        cus_email: customerEmail,
        cus_add1: 'Dhaka',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        cus_phone: customerPhone || '01700000000',
        shipping_method: 'NO',
        product_name: itemTitle,
        product_category: 'Education',
        product_profile: 'non-physical-goods',
      });

      const sslRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const sslData = (await sslRes.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
      if (sslData.status === 'SUCCESS' && sslData.GatewayPageURL) {
        res.status(200).json({
          mode: 'redirect',
          gatewayUrl: sslData.GatewayPageURL,
          tranId,
          amount: roundedAmount,
        });
        return;
      }
      res.status(502).json({ error: sslData.failedreason || 'SSLCommerz সেশন তৈরি করা যায়নি।' });
      return;
    }

    const sessionToken = signCheckoutSession({
      tranId,
      itemId,
      amount: roundedAmount,
      customerEmail,
      method,
      exp: Date.now() + 30 * 60 * 1000,
    });

    res.status(200).json({
      mode: 'sandbox',
      tranId,
      amount: roundedAmount,
      method,
      itemTitle,
      sessionToken,
    });
  } catch (error) {
    console.error('Vercel create-session error:', error);
    res.status(500).json({ error: 'পেমেন্ট সেশন তৈরি করতে সমস্যা হয়েছে।' });
  }
}
