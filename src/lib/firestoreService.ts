import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CurrencyCode,
  DailyLimitRecord,
  ExpenseInput,
  ExpenseRecord,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/expense';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getTodayKey, roundMoney, shiftDateKey } from './format';

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const cleanName = (displayName || email.split('@')[0] || 'Account').trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
    const cleanEmail = email.trim().slice(0, VALIDATION_LIMITS.EMAIL_MAX);
    const profilePayload = {
      uid,
      displayName: cleanName || 'Account',
      email: cleanEmail,
      currency: 'USD' as CurrencyCode,
      defaultDailyLimit: 50,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      uid,
      displayName: profilePayload.displayName,
      email: profilePayload.email,
      currency: profilePayload.currency,
      defaultDailyLimit: profilePayload.defaultDailyLimit,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: { defaultDailyLimit?: number; currency?: CurrencyCode; displayName?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.defaultDailyLimit !== undefined) {
    const num = roundMoney(updates.defaultDailyLimit);
    if (num <= 0 || num > VALIDATION_LIMITS.MAX_AMOUNT) {
      throw new Error(`Daily limit must be between 0.01 and ${VALIDATION_LIMITS.MAX_AMOUNT}.`);
    }
    payload.defaultDailyLimit = num;
  }
  if (updates.currency !== undefined) {
    payload.currency = updates.currency;
  }
  if (updates.displayName !== undefined) {
    payload.displayName = updates.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Account';
  }
  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeExpenses(
  uid: string,
  onData: (expenses: ExpenseRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/expenses`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExpenseRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExpenseRecord, 'id'>),
      }));
      // Secondary sort by createdAt millis descending when available
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        const aTime = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const bTime = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeDailyLimits(
  uid: string,
  onData: (limits: DailyLimitRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/dailyLimits`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DailyLimitRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DailyLimitRecord, 'id'>),
      }));
      items.sort((a, b) => b.date.localeCompare(a.date));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function sanitizeExpenseInput(input: ExpenseInput) {
  const title = input.title.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX);
  const amount = roundMoney(Number(input.amount));
  const note = input.note.trim().slice(0, VALIDATION_LIMITS.EXPENSE_NOTE_MAX);
  if (!title) throw new Error('Please enter an item or merchant name.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > VALIDATION_LIMITS.MAX_AMOUNT) {
    throw new Error(`Amount must be greater than 0 and up to ${VALIDATION_LIMITS.MAX_AMOUNT}.`);
  }
  if (!VALIDATION_LIMITS.DATE_PATTERN.test(input.date)) {
    throw new Error('Please pick a valid date.');
  }
  return {
    title,
    amount,
    category: input.category,
    type: input.type,
    paymentMethod: input.paymentMethod,
    date: input.date,
    note,
  };
}

export async function createExpense(uid: string, input: ExpenseInput): Promise<string> {
  const path = `users/${uid}/expenses`;
  const clean = sanitizeExpenseInput(input);
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(uid: string, expenseId: string, input: ExpenseInput): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  const clean = sanitizeExpenseInput(input);
  try {
    await updateDoc(doc(db, 'users', uid, 'expenses', expenseId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeExpense(uid: string, expenseId: string): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertDailyLimit(
  uid: string,
  dateKey: string,
  limitAmount: number,
  note: string,
  existsAlready: boolean
): Promise<void> {
  if (!VALIDATION_LIMITS.DATE_PATTERN.test(dateKey)) {
    throw new Error('Invalid date format.');
  }
  const cleanLimit = roundMoney(Number(limitAmount));
  if (!Number.isFinite(cleanLimit) || cleanLimit <= 0 || cleanLimit > VALIDATION_LIMITS.MAX_AMOUNT) {
    throw new Error(`Daily limit must be greater than 0 and up to ${VALIDATION_LIMITS.MAX_AMOUNT}.`);
  }
  const cleanNote = note.trim().slice(0, VALIDATION_LIMITS.LIMIT_NOTE_MAX);
  const path = `users/${uid}/dailyLimits/${dateKey}`;
  const ref = doc(db, 'users', uid, 'dailyLimits', dateKey);
  try {
    if (existsAlready) {
      await updateDoc(ref, {
        limitAmount: cleanLimit,
        note: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        date: dateKey,
        limitAmount: cleanLimit,
        note: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDailyLimit(uid: string, dateKey: string): Promise<void> {
  const path = `users/${uid}/dailyLimits/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'dailyLimits', dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadSampleExpenses(uid: string, baseDailyLimit: number): Promise<void> {
  const path = `users/${uid}/expenses`;
  const today = getTodayKey();
  const unit = Math.max(10, Math.round(baseDailyLimit));
  const samples: Array<Omit<ExpenseInput, 'date'> & { offset: number }> = [
    { offset: 0, title: 'Morning Espresso & Toast', amount: roundMoney(unit * 0.16), category: 'Food', type: 'want', paymentMethod: 'card', note: 'Before commute' },
    { offset: 0, title: 'Metro Day Pass', amount: roundMoney(unit * 0.12), category: 'Transport', type: 'need', paymentMethod: 'digital', note: '' },
    { offset: 0, title: 'Fresh Produce & Milk', amount: roundMoney(unit * 0.56), category: 'Groceries', type: 'need', paymentMethod: 'card', note: 'Local market' },
    { offset: -1, title: 'Takeout Lunch Bowl', amount: roundMoney(unit * 0.34), category: 'Food', type: 'want', paymentMethod: 'digital', note: '' },
    { offset: -1, title: 'Pharmacy Essentials', amount: roundMoney(unit * 0.28), category: 'Health', type: 'need', paymentMethod: 'card', note: '' },
    { offset: -1, title: 'Headphone Cable', amount: roundMoney(unit * 0.46), category: 'Shopping', type: 'want', paymentMethod: 'card', note: 'Impulse replacement' },
    { offset: -2, title: 'City Bus Fare', amount: roundMoney(unit * 0.10), category: 'Transport', type: 'need', paymentMethod: 'cash', note: '' },
    { offset: -2, title: 'Home Cooked Groceries', amount: roundMoney(unit * 0.48), category: 'Groceries', type: 'need', paymentMethod: 'card', note: '' },
    { offset: -3, title: 'Cinema Ticket', amount: roundMoney(unit * 0.32), category: 'Entertainment', type: 'want', paymentMethod: 'digital', note: '' },
    { offset: -4, title: 'Phone Bill Share', amount: roundMoney(unit * 0.52), category: 'Bills', type: 'need', paymentMethod: 'bank', note: 'Monthly plan' },
  ];

  try {
    const batch = writeBatch(db);
    samples.forEach((item) => {
      const ref = doc(collection(db, path));
      batch.set(ref, {
        ownerId: uid,
        title: item.title,
        amount: item.amount,
        category: item.category,
        type: item.type,
        paymentMethod: item.paymentMethod,
        date: shiftDateKey(today, item.offset),
        note: item.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
