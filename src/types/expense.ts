export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export type ExpenseCategory =
  | 'Food'
  | 'Groceries'
  | 'Transport'
  | 'Shopping'
  | 'Bills'
  | 'Entertainment'
  | 'Health'
  | 'Other';

export type ExpenseType = 'need' | 'want';

export type PaymentMethod = 'card' | 'cash' | 'digital' | 'bank';

export type BudgetStatus = 'safe' | 'warning' | 'exceeded';

export type AppView = 'overview' | 'expenses' | 'limits' | 'insights';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  defaultDailyLimit: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseRecord {
  id: string;
  ownerId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  type: ExpenseType;
  paymentMethod: PaymentMethod;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyLimitRecord {
  id: string; // YYYY-MM-DD
  ownerId: string;
  date: string;
  limitAmount: number;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  type: ExpenseType;
  paymentMethod: PaymentMethod;
  date: string;
  note: string;
}

export interface BudgetAlertEvent {
  id: string;
  date: string;
  status: 'warning' | 'exceeded';
  spent: number;
  limit: number;
  ratio: number;
  triggerTitle: string;
}

export const CATEGORIES: ExpenseCategory[] = [
  'Food',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Other',
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'card', label: 'Card' },
  { value: 'digital', label: 'Digital / UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank transfer' },
];

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string; locale: string }[] = [
  { code: 'USD', symbol: '$', label: 'US Dollar (USD)', locale: 'en-US' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR)', locale: 'en-IN' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR)', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP)', locale: 'en-GB' },
];

// Validation constants synchronized verbatim with firebase-blueprint.json
export const VALIDATION_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  TITLE_MAX: 100,
  EXPENSE_NOTE_MAX: 300,
  LIMIT_NOTE_MAX: 160,
  MAX_AMOUNT: 1000000,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
} as const;
