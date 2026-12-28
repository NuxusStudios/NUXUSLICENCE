import type {
  Account,
  Appointment,
  Consent,
  Feedback,
  Otp,
  Preferences,
  SavedCard,
  AccessLogEntry,
  Credential,
  Fine,
  InboxMessage,
  Payment,
  RegistryPerson,
  ServiceRequest,
  SignatureRecord,
  UnmatchedCameraEvent,
  Vehicle,
} from './types.js';

/**
 * In-memory persistence. Every collection is a Map so the store can be swapped
 * for Postgres (see docs/ARCHITECTURE.md) without changing route handlers:
 * handlers only use the methods below.
 */
export class Store {
  // Mirror of the authoritative registry (read-only in production; synced via
  // the registry integration adapter).
  people = new Map<string, RegistryPerson>();
  credentials = new Map<string, Credential>();
  vehicles = new Map<string, Vehicle>();

  // Owned by this platform.
  accounts = new Map<string, Account>();
  fines = new Map<string, Fine>();
  inbox = new Map<string, InboxMessage>();
  payments = new Map<string, Payment>();
  serviceRequests = new Map<string, ServiceRequest>();
  signatures = new Map<string, SignatureRecord>();
  accessLog = new Map<string, AccessLogEntry>();
  appointments = new Map<string, Appointment>();
  consents = new Map<string, Consent>();
  cards = new Map<string, SavedCard>();
  preferences = new Map<string, Preferences>();
  feedback: Feedback[] = [];
  otps = new Map<string, Otp>();
  passwordResets = new Map<string, { id: string; accountId?: string; otpId?: string; verified: boolean; expiresAt: number }>();
  /** Personalized plate combinations ordered through the app. */
  reservedPlates = new Set<string>();
  unmatchedCameraEvents: UnmatchedCameraEvent[] = [];
  /** Idempotency: upstream camera event id -> fine id. */
  processedCameraEvents = new Map<string, string>();
  /** Idempotency: parking penalty-notice number -> fine id. */
  processedParkingEvents = new Map<string, string>();
  /** Idempotency: POA "locationCode|offenceNumber" -> fine id (add-by-number). */
  processedPoaTickets = new Map<string, string>();
  unmatchedParkingEvents: { event: import('./parking.js').ParkingEvent; reason: 'plate_not_found' | 'out_of_province'; receivedAt: string }[] = [];
  /** Revoked presentation token ids (e.g. device reported lost). */
  revokedPresentationIds = new Set<string>();
  /** Accounts whose wallet was remotely wiped; presentations issued before this time are rejected. */
  walletRevokedAt = new Map<string, number>();

  findPersonByLicence(licenceNumber: string): RegistryPerson | undefined {
    const normalized = normalizeLicence(licenceNumber);
    for (const p of this.people.values()) {
      if (normalizeLicence(p.licenceNumber) === normalized) return p;
    }
    return undefined;
  }

  findAccountByEmail(email: string): Account | undefined {
    const e = email.trim().toLowerCase();
    for (const a of this.accounts.values()) if (a.email === e) return a;
    return undefined;
  }

  findAccountByPerson(personId: string): Account | undefined {
    for (const a of this.accounts.values()) if (a.personId === personId) return a;
    return undefined;
  }

  findVehicleByPlate(plate: string, jurisdiction: string): Vehicle | undefined {
    const p = normalizePlate(plate);
    for (const v of this.vehicles.values()) {
      if (normalizePlate(v.plate) === p && v.jurisdiction === jurisdiction) return v;
    }
    return undefined;
  }

  /**
   * Erase an account and what it owned. Payments stay: receipts must be kept.
   * A made-up resident goes too; a real person's record and tickets belong to
   * the registry and stay.
   */
  removeAccount(id: string): void {
    const account = this.accounts.get(id);
    if (!account) return;
    for (const map of [this.inbox, this.serviceRequests, this.signatures, this.accessLog, this.appointments, this.consents, this.cards]) {
      for (const [key, record] of map as Map<string, { accountId: string }>) if (record.accountId === id) map.delete(key);
    }
    this.feedback = this.feedback.map((f) => (f.accountId === id ? { ...f, accountId: undefined } : f));
    this.preferences.delete(id);
    this.walletRevokedAt.delete(id);
    this.accounts.delete(id);
    if (!this.people.get(account.personId)?.isDemo) return;
    this.people.delete(account.personId);
    for (const [key, v] of this.vehicles) if (v.ownerPersonId === account.personId) this.vehicles.delete(key);
    for (const [key, c] of this.credentials) if (c.personId === account.personId) this.credentials.delete(key);
    for (const [key, f] of this.fines) if (f.personId === account.personId) this.fines.delete(key);
  }

  credentialsFor(personId: string): Credential[] {
    return [...this.credentials.values()].filter((c) => c.personId === personId);
  }

  vehiclesFor(personId: string): Vehicle[] {
    return [...this.vehicles.values()].filter((v) => v.ownerPersonId === personId);
  }

  finesFor(personId: string): Fine[] {
    return newestFirst(this.fines)
      .filter((f) => f.personId === personId)
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  }

  inboxFor(accountId: string): InboxMessage[] {
    return newestFirst(this.inbox)
      .filter((m) => m.accountId === accountId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  paymentsFor(accountId: string): Payment[] {
    return newestFirst(this.payments)
      .filter((p) => p.accountId === accountId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  requestsFor(accountId: string) {
    return newestFirst(this.serviceRequests).filter((r) => r.accountId === accountId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  appointmentsFor(accountId: string): Appointment[] {
    return [...this.appointments.values()].filter((a) => a.accountId === accountId).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }

  consentsFor(accountId: string): Consent[] {
    return newestFirst(this.consents).filter((c) => c.accountId === accountId).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  }

  cardsFor(accountId: string): SavedCard[] {
    return [...this.cards.values()].filter((c) => c.accountId === accountId);
  }

  accessLogFor(accountId: string): AccessLogEntry[] {
    return newestFirst(this.accessLog)
      .filter((e) => e.accountId === accountId)
      .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt));
  }
}

/** Newest insertion first, so records created in the same millisecond still list in order. */
function newestFirst<T>(map: Map<string, T>): T[] {
  return [...map.values()].reverse();
}

export function normalizeLicence(n: string): string {
  return n.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

export function normalizePlate(p: string): string {
  return p.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}
