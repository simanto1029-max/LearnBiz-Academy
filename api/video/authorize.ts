import fs from 'node:fs';
import path from 'node:path';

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

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const PUBLIC_FIREBASE_CONFIG_FALLBACK: FirebaseClientConfig = {
  projectId: 'gen-lang-client-0404816387',
  apiKey: 'AIzaSyDs5Hy9bjsiDxrAAePMlBYPOT8Jk3LlPlA',
  firestoreDatabaseId: 'ai-studio-628372fa-e8b6-43e4-8a85-4c0d088cfa97',
};

function loadFirebaseConfig(): FirebaseClientConfig {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Partial<FirebaseClientConfig>;
      if (parsed.projectId && parsed.apiKey && parsed.firestoreDatabaseId) {
        return {
          projectId: parsed.projectId,
          apiKey: parsed.apiKey,
          firestoreDatabaseId: parsed.firestoreDatabaseId,
        };
      }
    }
  } catch {
    // use fallback config
  }
  return PUBLIC_FIREBASE_CONFIG_FALLBACK;
}

function getHeader(req: ServerlessReq, name: string): string {
  const val = req.headers?.[name] ?? req.headers?.[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

function formatStudentId(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return clean ? `LB-${clean.slice(0, 8)}` : 'LB-STUDENT';
}

export async function handleVideoAuthorizeRequest(
  req: ServerlessReq,
  res: ServerlessRes
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const authHeader = getHeader(req, 'authorization');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken || idToken.length > 4096) {
      res.status(401).json({ error: 'ভিডিও দেখতে অনুগ্রহ করে লগইন করুন।' });
      return;
    }

    const body = req.body || {};
    const productId = String(body.productId || '').trim();
    const lessonId = String(body.lessonId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId) || !/^[a-zA-Z0-9_-]{1,128}$/.test(lessonId)) {
      res.status(400).json({ error: 'অবৈধ কোর্স বা লেসন আইডি।' });
      return;
    }

    const fbCfg = loadFirebaseConfig();

    // 1. Verify Firebase ID Token with Google Identity Toolkit
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbCfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ হয়েছে। পুনরায় লগইন করুন।' });
      return;
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; displayName?: string; email?: string }>;
    };
    const fbUser = lookupData.users?.[0];
    const uid = fbUser?.localId || '';
    if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
      res.status(401).json({ error: 'অ্যাকাউন্ট যাচাই করা যায়নি।' });
      return;
    }

    const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbCfg.projectId
    )}/databases/${encodeURIComponent(fbCfg.firestoreDatabaseId)}/documents`;
    const authHeaders = { Authorization: `Bearer ${idToken}` };

    // 2. Fetch protected courseVideos doc (Firestore Security Rules enforce enrollment / admin / free)
    const vaultRes = await fetch(`${firestoreBase}/courseVideos/${encodeURIComponent(productId)}`, {
      headers: authHeaders,
    });

    if (vaultRes.status === 403) {
      res.status(403).json({
        error: 'এই কোর্সের ভিডিও দেখার অনুমতি নেই। কোর্সটি এনরোল বা পারচেজ করুন।',
      });
      return;
    }

    if (!vaultRes.ok) {
      res.status(404).json({ error: 'কোর্স ভিডিও ভল্ট পাওয়া যায়নি।' });
      return;
    }

    const vaultDoc = (await vaultRes.json()) as {
      fields?: {
        lessons?: {
          mapValue?: {
            fields?: Record<string, { stringValue?: string }>;
          };
        };
      };
    };

    const videoSource =
      vaultDoc.fields?.lessons?.mapValue?.fields?.[lessonId]?.stringValue?.trim() || '';

    res.status(200).json({
      authorized: true,
      studentName: fbUser?.displayName || fbUser?.email?.split('@')[0] || 'Student',
      studentId: formatStudentId(uid),
      videoSource,
      verifiedAt: Date.now(),
    });
  } catch (error) {
    console.error('Video authorize error:', error);
    res.status(500).json({ error: 'ভিডিও অ্যাক্সেস যাচাই করতে সমস্যা হয়েছে।' });
  }
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  await handleVideoAuthorizeRequest(req, res);
}
