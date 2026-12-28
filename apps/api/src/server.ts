import { buildApp } from './app.js';
import { config, missingSecrets } from './config.js';
import { pruneUnmatchedCameraEvents } from './fines.js';
import { setIdentityProvider, vendorIdentityProvider } from './identity.js';
import { setPaymentProvider, stripePaymentProvider } from './payments.js';
import { attachPersistence } from './persistence.js';
import { seed, DEMO_EMAIL, DEMO_PASSWORD } from './seed.js';
import { Store } from './store.js';

// No top-level await: some runtimes (e.g. LiteSpeed's lsnode) load the entry
// with require(), which rejects an ESM graph that uses top-level await. Run
// startup inside main() and invoke it instead.
async function main() {
  // Select real integrations from config; everything defaults to the demo
  // adapters so dev and tests never reach an external service.
  if (config.payments.provider === 'stripe') setPaymentProvider(stripePaymentProvider);
  if (config.identity.provider === 'vendor') setIdentityProvider(vendorIdentityProvider);

  const store = new Store();
  let db: import('./db.js').Database | undefined;
  let counts: Record<string, number> | undefined;
  if (config.databaseUrl) {
    const { createPool, Database } = await import('./db.js');
    db = new Database(store, createPool(config.databaseUrl));
    counts = await db.load();
  } else if (config.seedDemoData) {
    await seed(store);
  }

  const database = db;
  const app = await buildApp({
    store,
    logger: true,
    ...(database ? { findAccount: (id: string) => database.findAccount(id), deleteAccount: (id: string) => database.deleteAccount(id), ready: () => database.ping() } : {}),
  });
  if (database) {
    database.attach(app);
    app.log.info({ counts }, 'database: loaded');
  } else if (config.dataDir) {
    // Durable snapshot persistence (restores over the seed when a snapshot exists).
    await attachPersistence(app, store, config.dataDir);
  } else {
    app.log.warn('No DATABASE_URL: everything is kept in memory and lost on restart.');
  }
  if (missingSecrets.length) app.log.warn(`Not set, using a random value until the next restart: ${missingSecrets.join(', ')}`);
  if (!config.signingKeyPem) app.log.warn('No SIGNING_PRIVATE_KEY_PEM: signatures made now cannot be checked after a restart.');
  await app.listen({ port: config.port, host: config.host });

  // Finish open requests and save before the host stops the process.
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void app.close().then(() => process.exit(0)));

  if (config.seedDemoData && !database) {
    app.log.info(`Demo account: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  }

  // Nightly licence-status sweep (in addition to the on-open refresh). A real
  // deployment would run this from a scheduler/worker rather than in-process.
  const DAY = 86_400_000;
  const sweep = () =>
    app
      .sweepLicenceStatuses()
      .then((r) => app.log.info(`licence-status sweep: checked ${r.checked}, changed ${r.changed}`))
      .catch((err) => app.log.error({ err }, 'licence-status sweep error'));
  const sweepPoa = () =>
    app
      .sweepPOACaseStatuses()
      .then((r) => app.log.info(`POA case-status sweep: checked ${r.checked}, changed ${r.changed}`))
      .catch((err) => app.log.error({ err }, 'POA case-status sweep error'));
  const prune = () => {
    const n = pruneUnmatchedCameraEvents(store, config.camera.unmatchedRetentionDays);
    if (n > 0) app.log.info(`pruned ${n} expired unmatched camera event(s)`);
  };
  const timer = setInterval(() => {
    void sweep();
    void sweepPoa();
    prune();
  }, DAY);
  timer.unref?.();
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
