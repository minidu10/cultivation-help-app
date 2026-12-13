import { randomUUID } from 'node:crypto';

/**
 * Test data builders. Every test gets its own unique email, so tests can run
 * in parallel and never depend on data another test created.
 */

export const VALID_PASSWORD = 'Harvest#2026';

export function uniqueEmail(prefix = 'e2e') {
  return `${prefix}.${randomUUID().slice(0, 12)}@example.com`;
}

export type NewUser = {
  fullName: string;
  email: string;
  password: string;
  city?: string;
  phone?: string;
};

export function buildUser(overrides: Partial<NewUser> = {}): NewUser {
  return {
    fullName: 'Kamal Perera',
    email: uniqueEmail(),
    password: VALID_PASSWORD,
    city: 'Polonnaruwa',
    ...overrides,
  };
}

export type NewCrop = {
  name: string;
  variety?: string;
  fieldLocation?: string;
  fieldSizeAcres?: number;
  plantingDate: string;
  expectedHarvestDate?: string;
  notes?: string;
};

export function buildCrop(overrides: Partial<NewCrop> = {}): NewCrop {
  return {
    name: `Paddy ${randomUUID().slice(0, 6)}`,
    variety: 'Samba',
    fieldLocation: 'Polonnaruwa',
    fieldSizeAcres: 2.5,
    plantingDate: isoDate(-60),
    expectedHarvestDate: isoDate(60),
    ...overrides,
  };
}

export type NewExpense = {
  category: 'FERTILIZER' | 'LABOR' | 'TRANSPORT' | 'EQUIPMENT' | 'SEEDS' | 'PESTICIDES' | 'IRRIGATION' | 'MISCELLANEOUS';
  description: string;
  amount: number;
  expenseDate: string;
  notes?: string;
};

export type NewHarvest = {
  harvestDate: string;
  quantity: number;
  unit: 'KG' | 'TONNE' | 'BUSHEL' | 'POUND' | 'LITER';
  pricePerUnit: number;
  buyerName?: string;
  notes?: string;
};

/** A yyyy-mm-dd date `days` from today (negative for the past), in local time. */
export function isoDate(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** How the app writes money: "Rs. 12,500". */
export function rupees(value: number) {
  return `Rs. ${value.toLocaleString('en-GB')}`;
}

/** How the app writes a date: "10 Feb 2026". */
export function displayDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
