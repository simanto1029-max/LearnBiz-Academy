import { signPaymentToken, verifyCheckoutSession } from '../_signing';

interface ServerlessReq {
  method?: string;
  body?: Record<string, unknown>;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = req.body || {};
  const tranId = String(body.tranId || '').trim();
  const accountRef = String(body.accountRef || '').trim();
  const otp = String(body.otp || '').trim();
  const sessionToken = String(body.sessionToken || '').trim();

  const session = verifyCheckoutSession(sessionToken);
  if (!session || session.tranId !== tranId) {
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

  const paymentToken = signPaymentToken(
    'LB',
    session.tranId,
    session.itemId,
    session.amount,
    session.customerEmail
  );

  res.status(200).json({
    verified: true,
    tranId: session.tranId,
    itemId: session.itemId,
    amount: session.amount,
    method: session.method,
    paymentToken,
    paidAt: Date.now(),
  });
}
