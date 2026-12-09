import crypto from 'node:crypto';

function getSigningSecret(): string {
  return (
    process.env.PAYMENT_SIGNING_SECRET ||
    process.env.GEMINI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    'learnbiz-local-sandbox-secret'
  );
}

export interface SignedCheckoutPayload {
  tranId: string;
  itemId: string;
  amount: number;
  customerEmail: string;
  method: string;
  exp: number;
}

export function signPaymentToken(
  prefix: 'LB' | 'SSL',
  tranId: string,
  itemId: string,
  amount: number,
  customerEmail: string
): string {
  const safeId = tranId.replace(/[^a-zA-Z0-9_-]/g, '');
  const normalizedTranId = safeId.startsWith(prefix) ? safeId : `${prefix}${safeId}`;
  const hmac = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${normalizedTranId}:${itemId}:${amount}:${customerEmail.toLowerCase()}`)
    .digest('hex');
  return `${normalizedTranId}.${hmac}`;
}

export function signCheckoutSession(payload: SignedCheckoutPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCheckoutSession(token: string): SignedCheckoutPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedCheckoutPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}
