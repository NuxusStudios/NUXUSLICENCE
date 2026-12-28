import { connect } from 'node:http2';
import { importPKCS8, SignJWT } from 'jose';
import { config } from './config.js';
import { newId } from './crypto.js';
import type { Store } from './store.js';
import type { Account, InboxMessage } from './types.js';

export interface PushSender {
  send(tokens: string[], message: { title: string; body: string; data?: Record<string, string> }): Promise<void>;
}

let token: { jwt: string; madeAt: number } | undefined;
/** Apple asks for one token to be reused for 20 to 60 minutes. */
async function providerToken(teamId: string, keyId: string, pem: string): Promise<string> {
  if (!token || Date.now() - token.madeAt > 45 * 60_000) {
    const jwt = await new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: keyId }).setIssuer(teamId).setIssuedAt().sign(await importPKCS8(pem, 'ES256'));
    token = { jwt, madeAt: Date.now() };
  }
  return token.jwt;
}

/**
 * Sends straight to Apple (APNs over HTTP/2). Does nothing until the APPLE_* keys
 * are set. iPhone only: Android would need a Firebase project.
 */
export const applePushSender: PushSender = {
  async send(tokens, message) {
    const { teamId, keyId, privateKeyPem, clientId, pushUrl } = config.apple;
    if (!teamId || !keyId || !privateKeyPem || tokens.length === 0) return;
    const authorization = `bearer ${await providerToken(teamId, keyId, privateKeyPem)}`;
    const payload = JSON.stringify({ aps: { alert: { title: message.title, body: message.body }, sound: 'default' }, body: message.data });
    const session = connect(pushUrl);
    try {
      await new Promise<void>((resolve, reject) => {
        session.on('error', reject);
        session.setTimeout(10_000, () => reject(new Error('Apple did not answer')));
        const sends = tokens.map(
          (device) =>
            new Promise<void>((done, fail) => {
              const req = session.request({ ':method': 'POST', ':path': `/3/device/${device}`, authorization, 'apns-topic': clientId, 'apns-push-type': 'alert' });
              let status = 0;
              let answer = '';
              req.setEncoding('utf8');
              req.on('response', (h) => (status = Number(h[':status'])));
              req.on('data', (chunk: string) => (answer += chunk));
              req.on('error', fail);
              req.on('end', () => {
                // The reason ("BadDeviceToken", "Unregistered"...) is safe to log; the device token isn't.
                if (status !== 200) console.warn(`Apple refused a notification: ${status} ${answer}`);
                done();
              });
              req.end(payload);
            }),
        );
        Promise.all(sends).then(() => resolve(), reject);
      });
    } finally {
      session.destroy();
    }
  },
};

let pushSender: PushSender = applePushSender;

export function setPushSender(sender: PushSender) {
  pushSender = sender;
}

/**
 * Write to the citizen's digital mailbox and fire a push notification. The push
 * shows on a locked phone, so it never says what the message is about (Apple
 * also forbids personal details in one, guideline 4.5.4).
 */
export function notify(
  store: Store,
  account: Account,
  message: Pick<InboxMessage, 'category' | 'title' | 'body' | 'link'>,
): InboxMessage {
  const entry: InboxMessage = {
    id: newId('msg'),
    accountId: account.id,
    createdAt: new Date().toISOString(),
    read: false,
    ...message,
  };
  store.inbox.set(entry.id, entry);
  void pushSender
    .send(account.pushTokens, {
      title: 'Polis Pass',
      body: account.language === 'fr' ? 'Vous avez un nouveau message. Ouvrez l’application pour le lire.' : 'You have a new message. Open the app to read it.',
      data: message.link ? { link: message.link } : undefined,
    })
    .catch(() => {
      // Push is best-effort; the inbox entry is the durable record.
    });
  return entry;
}
