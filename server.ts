import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAiChatRequest } from './api/ai-chat';
import { handleVideoAuthorizeRequest } from './api/video/authorize';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SIGNING_SECRET = process.env.PAYMENT_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

interface PendingPaymentSession {
  tranId: string;
  itemId: string;
  itemTitle: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  method: string;
  couponCode: string;
  createdAt: number;
}

const pendingSessions = new Map<string, PendingPaymentSession>();
const verifiedTransactions = new Map<string, { tranId: string; itemId: string; amount: number; customerEmail: string; method: string; paymentToken: string; paidAt: number }>();

const ALLOWED_METHODS = new Set(['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard']);

function cleanExpiredSessions() {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [k, v] of pendingSessions.entries()) {
    if (v.createdAt < cutoff) pendingSessions.delete(k);
  }
}

function signPaymentToken(prefix: 'LB' | 'SSL', tranId: string, itemId: string, amount: number, customerEmail: string): string {
  const safeId = tranId.replace(/[^a-zA-Z0-9_-]/g, '');
  const normalizedTranId = safeId.startsWith(prefix) ? safeId : `${prefix}${safeId}`;
  const hmac = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${normalizedTranId}:${itemId}:${amount}:${customerEmail.toLowerCase()}`)
    .digest('hex');
  return `${normalizedTranId}.${hmac}`;
}

function verifyPaymentTokenSignature(token: string, itemId: string, amount: number, customerEmail: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [tranId, providedHex] = parts;
  if (!/^(LB|SSL)[A-Za-z0-9_-]+$/.test(tranId) || !/^[a-f0-9]{64}$/.test(providedHex)) return false;
  const expectedHex = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${tranId}:${itemId}:${amount}:${customerEmail.toLowerCase()}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(providedHex, 'hex'), Buffer.from(expectedHex, 'hex'));
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Payment gateway status endpoint (exposes zero secrets)
  app.get('/api/payments/config', (_req, res) => {
    const hasSsl = Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWD);
    const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';
    res.json({
      mode: hasSsl ? (isSandbox ? 'sslcommerz_sandbox' : 'sslcommerz_live') : 'interactive_sandbox',
      supportedMethods: ['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard'],
    });
  });

  // Create checkout payment session (SSLCommerz API when configured, or signed Interactive Sandbox Gateway)
  app.post('/api/payments/create-session', async (req, res) => {
    try {
      cleanExpiredSessions();
      const body = req.body || {};
      const itemId = String(body.itemId || '').trim();
      const itemTitle = String(body.itemTitle || '').trim().slice(0, 180);
      const amount = Number(body.amount);
      const customerName = String(body.customerName || '').trim().slice(0, 120);
      const customerEmail = String(body.customerEmail || '').trim().toLowerCase().slice(0, 200);
      const customerPhone = String(body.customerPhone || '01700000000').trim().slice(0, 40);
      const method = String(body.method || 'bKash').trim();
      const couponCode = String(body.couponCode || '').trim().toUpperCase().slice(0, 40);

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

      const tranId = `LB${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const session: PendingPaymentSession = {
        tranId,
        itemId,
        itemTitle,
        amount: Math.round(amount),
        customerName,
        customerEmail,
        customerPhone,
        method,
        couponCode,
        createdAt: Date.now(),
      };
      pendingSessions.set(tranId, session);

      // Free / 100% coupon enrollment completes immediately with signed token
      if (session.amount === 0) {
        const paymentToken = signPaymentToken('LB', tranId, itemId, 0, customerEmail);
        pendingSessions.delete(tranId);
        res.json({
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
        const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
        const endpoint = isSandbox
          ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
          : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

        const params = new URLSearchParams({
          store_id: storeId,
          store_passwd: storePasswd,
          total_amount: String(session.amount),
          currency: 'BDT',
          tran_id: tranId,
          success_url: `${baseUrl}/api/payments/sslcommerz/callback?status=success`,
          fail_url: `${baseUrl}/api/payments/sslcommerz/callback?status=fail`,
          cancel_url: `${baseUrl}/api/payments/sslcommerz/callback?status=cancel`,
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
          res.json({
            mode: 'redirect',
            gatewayUrl: sslData.GatewayPageURL,
            tranId,
            amount: session.amount,
          });
          return;
        }
        res.status(502).json({ error: sslData.failedreason || 'SSLCommerz সেশন তৈরি করা যায়নি।' });
        return;
      }

      // Interactive Sandbox Gateway (no external merchant keys required)
      res.json({
        mode: 'sandbox',
        tranId,
        amount: session.amount,
        method,
        itemTitle,
      });
    } catch (error) {
      console.error('Payment create-session error:', error);
      res.status(500).json({ error: 'পেমেন্ট সেশন তৈরি করতে সমস্যা হয়েছে।' });
    }
  });

  // Sandbox Gateway OTP verification & signed payment token issuance
  app.post('/api/payments/sandbox/complete', (req, res) => {
    const body = req.body || {};
    const tranId = String(body.tranId || '').trim();
    const accountRef = String(body.accountRef || '').trim();
    const otp = String(body.otp || '').trim();

    const session = pendingSessions.get(tranId);
    if (!session) {
      res.status(404).json({ error: 'পেমেন্ট সেশন পাওয়া যায়নি বা মেয়াদ শেষ হয়েছে।' });
      return;
    }

    if (!accountRef || accountRef.length < 4) {
      res.status(400).json({ error: 'সঠিক মোবাইল নম্বর বা কার্ড নম্বর দিন।' });
      return;
    }

    if (otp !== '123456') {
      res.status(400).json({ error: 'ভুল OTP! স্যান্ডবক্স টেস্টের জন্য 123456 ব্যবহার করুন।' });
      return;
    }

    const paymentToken = signPaymentToken('LB', tranId, session.itemId, session.amount, session.customerEmail);
    const paidAt = Date.now();
    pendingSessions.delete(tranId);
    verifiedTransactions.set(tranId, {
      tranId,
      itemId: session.itemId,
      amount: session.amount,
      customerEmail: session.customerEmail,
      method: session.method,
      paymentToken,
      paidAt,
    });

    res.json({
      verified: true,
      tranId,
      paymentToken,
      amount: session.amount,
      method: session.method,
      paidAt,
    });
  });

  // SSLCommerz server-to-server validation callback
  app.post('/api/payments/sslcommerz/callback', async (req, res) => {
    const status = String(req.query.status || '');
    const tranId = String(req.body?.tran_id || '');
    const valId = String(req.body?.val_id || '');
    const session = pendingSessions.get(tranId);

    if (status !== 'success' || !session || !valId) {
      res.redirect(`/dashboard?payment=${encodeURIComponent(status || 'failed')}`);
      return;
    }

    try {
      const storeId = process.env.SSLCOMMERZ_STORE_ID || '';
      const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWD || '';
      const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';
      const validatorUrl = isSandbox
        ? `https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePasswd)}&format=json`
        : `https://securepay.sslcommerz.com/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePasswd)}&format=json`;

      const valRes = await fetch(validatorUrl);
      const valData = (await valRes.json()) as { status?: string; amount?: string; card_type?: string };

      if (valData.status === 'VALID' || valData.status === 'VALIDATED') {
        const paymentToken = signPaymentToken('SSL', tranId, session.itemId, session.amount, session.customerEmail);
        pendingSessions.delete(tranId);
        verifiedTransactions.set(tranId, {
          tranId,
          itemId: session.itemId,
          amount: session.amount,
          customerEmail: session.customerEmail,
          method: valData.card_type || session.method,
          paymentToken,
          paidAt: Date.now(),
        });
        res.redirect(`/dashboard?payment=success&tranId=${encodeURIComponent(tranId)}&itemId=${encodeURIComponent(session.itemId)}&token=${encodeURIComponent(paymentToken)}`);
        return;
      }
      res.redirect('/dashboard?payment=failed');
    } catch {
      res.redirect('/dashboard?payment=failed');
    }
  });

  // Verify signed payment token before writing or viewing receipt
  app.post('/api/payments/verify-token', (req, res) => {
    const body = req.body || {};
    const paymentToken = String(body.paymentToken || '');
    const itemId = String(body.itemId || '');
    const amount = Number(body.amount);
    const customerEmail = String(body.customerEmail || '').toLowerCase();

    const valid = verifyPaymentTokenSignature(paymentToken, itemId, amount, customerEmail);
    if (!valid) {
      res.status(403).json({ verified: false, error: 'পেমেন্ট টোকেন যাচাই ব্যর্থ হয়েছে।' });
      return;
    }
    res.json({ verified: true });
  });

  // Protected course video playback authorization
  app.post('/api/video/authorize', async (req, res) => {
    await handleVideoAuthorizeRequest(
      {
        method: req.method,
        body: req.body as Record<string, unknown>,
        headers: req.headers as Record<string, string | string[] | undefined>,
      },
      {
        status: (code: number) => {
          res.status(code);
          return {
            status: (c: number) => res.status(c) as never,
            json: (payload: unknown) => res.json(payload),
            setHeader: (name: string, value: string) => res.setHeader(name, value),
          };
        },
        json: (payload: unknown) => res.json(payload),
        setHeader: (name: string, value: string) => res.setHeader(name, value),
      }
    );
  });

  // Live website AI Course & Support Agent endpoint
  app.post('/api/ai-chat', async (req, res) => {
    const clientIp =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      'local-client';
    const result = await handleAiChatRequest({
      clientIp,
      body: req.body,
    });
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnBiz Academy server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
