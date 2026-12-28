import { randomUUID } from 'node:crypto';
import { hashPassword, newId, referenceNumber } from './crypto.js';
import { defaultPreferences, sampleAppointment, sampleConsents, sampleRequests } from './shared/platform.js';
import { parkingTimeline } from './shared/parking.js';
import { addDays, fineTotals } from './fines.js';
import type { Store } from './store.js';
import type { Account, Fine } from './types.js';

// All people, numbers and plates below are fictional demo data.
export const DEMO_EMAIL = 'demo@polispass.com';
export const DEMO_PASSWORD = 'Demo1234!';
/** Digital ID PIN for the demo account. */
export const DEMO_PIN = '2580';

export const DEMO_PEOPLE = {
  alex: { licenceNumber: 'T7654-32109-80514', dateOfBirth: '1990-05-14' },
  /** In the registry but without an app account: use to try registration. */
  sam: { licenceNumber: 'L4321-09876-50302', dateOfBirth: '1985-03-02' },
};

export const DEMO_PLATES = { alexCar: 'CVPS 123', alexBike: '7AB12', samCar: 'DEMO 456' };

const isoFrom = (now: Date) => (offsetDays: number) => addDays(now.toISOString(), offsetDays);

/**
 * Alex, the made-up resident: documents, vehicles, tickets, requests, a visit,
 * payments and messages, owned by `account`. `id` turns a fixed name into the
 * record's id, so testers can each have their own copy. Returns the person id.
 */
function addAlex(store: Store, account: Account, id: (name: string) => string, plates: { car: string; bike: string }): string {
  const now = new Date();
  const iso = isoFrom(now);

  const alex = {
    id: id('per_alex'),
    licenceNumber: DEMO_PEOPLE.alex.licenceNumber,
    givenNames: 'Alex Jordan',
    surname: 'Tremblay',
    dateOfBirth: DEMO_PEOPLE.alex.dateOfBirth,
    sex: 'X' as const,
    heightCm: 175,
    isDemo: true,
    address: { line1: '100 Example Street', line2: 'Unit 4', city: 'Toronto', province: 'ON', postalCode: 'M5V 0A1' },
  };
  store.people.set(alex.id, alex);

  store.vehicles.set(id('veh_alex_car'), {
    id: id('veh_alex_car'),
    ownerPersonId: alex.id,
    plate: plates.car,
    jurisdiction: 'ON',
    vin: '1HGCV1F30LA000001',
    make: 'Honda',
    model: 'Civic',
    year: 2021,
    colour: 'Blue',
    bodyType: 'SEDAN',
    plateValidationExpires: iso(24).slice(0, 10),
    insurance: { provider: 'Example Mutual', policyNumber: 'EM-55120-88', expiresOn: iso(140).slice(0, 10) },
  });
  store.vehicles.set(id('veh_alex_bike'), {
    id: id('veh_alex_bike'),
    ownerPersonId: alex.id,
    plate: plates.bike,
    jurisdiction: 'ON',
    vin: 'JYARN23E09A000002',
    make: 'Yamaha',
    model: 'MT-07',
    year: 2019,
    colour: 'Black',
    bodyType: 'MOTORCYCLE',
    plateValidationExpires: iso(210).slice(0, 10),
    insurance: { provider: 'Example Mutual', policyNumber: 'EM-55120-91', expiresOn: iso(140).slice(0, 10) },
  });

  store.credentials.set(id('cred_alex_dl'), {
    id: id('cred_alex_dl'),
    personId: alex.id,
    type: 'driver_licence',
    documentNumber: alex.licenceNumber,
    issuedOn: '2022-05-14',
    expiresOn: '2027-05-14',
    status: 'valid',
    licenceClass: 'G, M',
    discriminator: 'DD7K41093',
    controlNumber: 'CP0041977',
    conditions: ['X — corrective lenses'],
  });
  store.credentials.set(id('cred_alex_hc'), {
    id: id('cred_alex_hc'),
    personId: alex.id,
    type: 'health_card',
    documentNumber: '9876-543-210-XY',
    discriminator: 'HC2209318',
    issuedOn: '2023-05-14',
    expiresOn: '2028-05-14',
    status: 'valid',
  });
  store.credentials.set(id('cred_alex_vp_car'), {
    id: id('cred_alex_vp_car'),
    personId: alex.id,
    type: 'vehicle_permit',
    documentNumber: 'VP-21-0045521',
    issuedOn: '2021-08-02',
    expiresOn: iso(24).slice(0, 10),
    status: 'valid',
    vehicleId: id('veh_alex_car'),
  });
  store.credentials.set(id('cred_alex_vp_bike'), {
    id: id('cred_alex_vp_bike'),
    personId: alex.id,
    type: 'vehicle_permit',
    documentNumber: 'VP-19-0099310',
    issuedOn: '2019-04-20',
    expiresOn: iso(210).slice(0, 10),
    status: 'valid',
    vehicleId: id('veh_alex_bike'),
  });

  // Sanad-style extras: requests in each state, data requests, a visit, a saved card.
  for (const r of sampleRequests(account.id, now, newId, referenceNumber)) store.serviceRequests.set(r.id, { ...r, ...(r.paymentId ? { paymentId: id(r.paymentId) } : {}) });
  for (const c of sampleConsents(account.id, now, newId)) store.consents.set(c.id, c);
  const apt = sampleAppointment(account.id, now, newId, referenceNumber);
  store.appointments.set(apt.id, apt);
  store.cards.set(id('card_alex_visa'), { id: id('card_alex_visa'), accountId: account.id, brand: 'visa', last4: '4242', expiry: '08/29', addedAt: iso(-200) });
  store.preferences.set(account.id, { ...defaultPreferences(), favouriteCards: [id('cred_alex_dl'), id('cred_alex_vp_car'), id('cred_alex_hc')] });

  const fines: Fine[] = [
    {
      id: id('fine_rlc_1'),
      externalId: 'JPC-RLC-2026-000187',
      source: 'red_light_camera',
      liability: 'owner',
      personId: alex.id,
      vehicleId: id('veh_alex_car'),
      plate: plates.car,
      offence: 'Fail to stop for red light — vehicle owner (camera)',
      statute: 'Highway Traffic Act — red light camera, owner liability',
      location: 'Example Ave & Sample St (northbound)',
      municipality: 'Toronto',
      occurredAt: iso(-6),
      issuedAt: iso(-3),
      dueDate: iso(12),
      ...fineTotals(325),
      demeritPoints: 0,
      status: 'outstanding',
      evidence: { images: ['evidence://rlc-000187-a.jpg', 'evidence://rlc-000187-b.jpg'], secondsIntoRed: 1.4 },
      poaRef: { locationCode: '0311', offenceNumber: 'AJ472210' },
    },
    {
      id: id('fine_officer_1'),
      externalId: 'POA-4471-889120',
      source: 'officer_issued',
      liability: 'driver',
      personId: alex.id,
      offence: 'Speeding — 72 km/h in a 50 km/h zone',
      statute: 'Highway Traffic Act s.128',
      location: 'Lakeshore Example Blvd W',
      municipality: 'Toronto',
      occurredAt: iso(-20),
      issuedAt: iso(-20),
      dueDate: iso(-5),
      ...fineTotals(95),
      demeritPoints: 3,
      status: 'outstanding',
      poaRef: { locationCode: '0311', offenceNumber: 'AJ447189' },
    },
    {
      id: id('fine_ase_1'),
      externalId: 'JPC-ASE-2025-104552',
      source: 'speed_camera',
      liability: 'owner',
      personId: alex.id,
      vehicleId: id('veh_alex_car'),
      plate: plates.car,
      offence: 'Speeding 51 km/h in a 40 km/h zone — vehicle owner (camera)',
      statute: 'Highway Traffic Act s.128 — automated speed enforcement, owner liability',
      location: 'Sample Rd near Example Public School (community safety zone)',
      municipality: 'Toronto',
      occurredAt: '2025-10-02T14:12:00.000Z',
      issuedAt: '2025-10-09T10:00:00.000Z',
      dueDate: '2025-10-24T10:00:00.000Z',
      ...fineTotals(50),
      demeritPoints: 0,
      status: 'paid',
      evidence: { images: ['evidence://ase-104552.jpg'], recordedSpeedKmh: 51, postedLimitKmh: 40 },
      paymentId: id('pay_hist_1'),
    },
    {
      id: id('fine_parking_1'),
      externalId: 'PKG-TOR-77810023',
      source: 'parking',
      liability: 'owner',
      personId: alex.id,
      vehicleId: id('veh_alex_bike'),
      plate: plates.bike,
      offence: 'Park in a prohibited area during prohibited times',
      statute: 'Municipal parking by-law',
      location: '200 Sample Street',
      municipality: 'Toronto',
      occurredAt: iso(-2),
      issuedAt: iso(-2),
      dueDate: iso(43),
      setFine: 55,
      victimFineSurcharge: 0,
      courtCosts: 0,
      total: 55,
      demeritPoints: 0,
      status: 'outstanding',
      parking: parkingTimeline({ penaltyNoticeNumber: 'PKG-TOR-77810023', earlyAmount: 40, setFine: 55, issuedAt: iso(-2) }),
    },
  ];
  for (const f of fines) store.fines.set(f.id, f);

  store.payments.set(id('pay_hist_1'), {
    id: id('pay_hist_1'),
    accountId: account.id,
    purpose: 'fine',
    referenceId: id('fine_ase_1'),
    amount: fines[2]!.total,
    currency: 'CAD',
    method: 'card',
    cardLast4: '4242',
    status: 'succeeded',
    receiptNumber: 'RCPT-DEMO-0001',
    createdAt: '2025-10-11T16:30:00.000Z',
    label: 'Ticket JPC-ASE-2025-104552',
  });
  store.payments.set(id('pay_hist_2'), { id: id('pay_hist_2'), accountId: account.id, purpose: 'service_fee', referenceId: 'driver-record', amount: 12, currency: 'CAD', method: 'card', status: 'succeeded', receiptNumber: 'RCPT-DEMO-0002', createdAt: iso(-12), label: 'Driver record (abstract)', cardLast4: '4242' });
  store.payments.set(id('pay_hist_3'), { id: id('pay_hist_3'), accountId: account.id, purpose: 'service_fee', referenceId: 'birth-certificate', amount: 25, currency: 'CAD', method: 'interac', status: 'succeeded', receiptNumber: 'RCPT-DEMO-0003', createdAt: iso(-1), label: 'Birth certificate' });

  const msgs = [
    { category: 'fine' as const, title: 'New red light camera ticket', body: `Plate ${plates.car} was recorded at Example Ave & Sample St. Total payable: $390.00.`, link: `/fine/${id(id('fine_rlc_1'))}`, createdAt: iso(-3), read: false },
    { category: 'renewal' as const, title: 'Plate renewal due soon', body: `The plate validation for ${plates.car} expires in 24 days. Renew in the app in under a minute.`, link: `/vehicle/${id(id('veh_alex_car'))}`, createdAt: iso(-1), read: false },
    { category: 'security' as const, title: 'New device signed in', body: 'Your account was signed in on a new iPhone. If this was not you, revoke the device in Account → Devices.', createdAt: iso(-30), read: true },
  ];
  for (const m of msgs) {
    const msgId = newId('msg');
    store.inbox.set(msgId, { id: msgId, accountId: account.id, ...m });
  }

  return alex.id;
}

/**
 * Give a tester who signed in with an email code their own private copy of Alex.
 * Plates differ per copy so tickets pushed by plate reach the right tester.
 */
export function provisionDemoResident(store: Store, account: Account): string {
  const ids = new Map<string, string>();
  const id = (name: string) => {
    if (!ids.has(name)) ids.set(name, /^(per|veh|cred)_/.test(name) ? randomUUID() : newId(name));
    return ids.get(name)!;
  };
  const freePlate = (prefix: string) => {
    for (let n = 100; ; n++) {
      const plate = `${prefix}${n}`;
      if (plate !== DEMO_PLATES.alexCar && !store.findVehicleByPlate(plate, 'ON')) return plate;
    }
  };
  return addAlex(store, account, id, { car: freePlate('CVPS '), bike: freePlate('7A') });
}

/** The local demo: Alex with a password account, and Sam who has not signed up yet. */
export async function seed(store: Store): Promise<void> {
  const iso = isoFrom(new Date());
  const account: Account = {
    id: 'acc_alex',
    personId: 'per_alex',
    email: DEMO_EMAIL,
    phone: '+1 416 555 0100',
    passwordHash: await hashPassword(DEMO_PASSWORD),
    pinHash: await hashPassword(DEMO_PIN),
    language: 'en',
    createdAt: iso(-200),
    identityAssurance: 'IAL2',
    pushTokens: [],
  };
  store.accounts.set(account.id, account);
  addAlex(store, account, (name) => name, { car: DEMO_PLATES.alexCar, bike: DEMO_PLATES.alexBike });

  const sam = {
    id: 'per_sam',
    licenceNumber: DEMO_PEOPLE.sam.licenceNumber,
    givenNames: 'Sam',
    surname: 'Example',
    dateOfBirth: DEMO_PEOPLE.sam.dateOfBirth,
    sex: 'F' as const,
    heightCm: 168,
    address: { line1: '55 Placeholder Rd', city: 'Ottawa', province: 'ON', postalCode: 'K1A 0B1' },
  };
  store.people.set(sam.id, sam);
  store.vehicles.set('veh_sam_car', {
    id: 'veh_sam_car',
    ownerPersonId: sam.id,
    plate: DEMO_PLATES.samCar,
    jurisdiction: 'ON',
    vin: '2T1BURHE0KC000003',
    make: 'Toyota',
    model: 'Corolla',
    year: 2019,
    colour: 'Silver',
    bodyType: 'SEDAN',
    plateValidationExpires: iso(90).slice(0, 10),
    insurance: { provider: 'Sample Insurance Co.', policyNumber: 'SIC-0091', expiresOn: iso(60).slice(0, 10) },
  });
  store.credentials.set('cred_sam_dl', {
    id: 'cred_sam_dl',
    personId: sam.id,
    type: 'driver_licence',
    documentNumber: sam.licenceNumber,
    issuedOn: '2023-03-02',
    expiresOn: '2028-03-02',
    status: 'valid',
    licenceClass: 'G',
    discriminator: 'DD3Q88214',
    controlNumber: 'CP0090512',
  });
  store.credentials.set('cred_sam_vp', {
    id: 'cred_sam_vp',
    personId: sam.id,
    type: 'vehicle_permit',
    documentNumber: 'VP-19-0071234',
    issuedOn: '2019-06-11',
    expiresOn: iso(90).slice(0, 10),
    status: 'valid',
    vehicleId: 'veh_sam_car',
  });
}
