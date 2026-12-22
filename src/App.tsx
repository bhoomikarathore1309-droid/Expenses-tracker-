import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createExpense,
  deleteDailyLimit,
  ensureUserProfile,
  loadSampleExpenses,
  removeExpense,
  subscribeDailyLimits,
  subscribeExpenses,
  updateExpense,
  updateUserPreferences,
  upsertDailyLimit,
} from './lib/firestoreService';
import { evaluateBudgetStatus, getEffectiveLimit, getTodayKey } from './lib/format';
import {
  AppView,
  BudgetAlertEvent,
  CurrencyCode,
  DailyLimitRecord,
  ExpenseInput,
  ExpenseRecord,
  UserProfile,
} from './types/expense';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { OverviewView } from './components/OverviewView';
import { ExpensesView } from './components/ExpensesView';
import { DailyLimitsView } from './components/DailyLimitsView';
import { InsightsView } from './components/InsightsView';
import { ExpenseModal } from './components/ExpenseModal';
import { BudgetAlertModal } from './components/BudgetAlertModal';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'expenses', label: 'Expenses', icon: ListOrdered },
  { id: 'limits', label: 'Daily Limits', icon: SlidersHorizontal },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  expenses: 'Expenses',
  limits: 'Daily Limits',
  insights: 'Insights',
};

function DashboardApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [dailyLimits, setDailyLimits] = useState<DailyLimitRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey());

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseModalDate, setExpenseModalDate] = useState<string>(getTodayKey());
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);

  const [alertEvent, setAlertEvent] = useState<BudgetAlertEvent | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setExpenses([]);
        setDailyLimits([]);
        setDataLoading(false);
        setAuthReady(true);
        return;
      }

      setDataLoading(true);
      setDataError(null);
      try {
        const ensured = await ensureUserProfile(
          nextUser.uid,
          nextUser.email || '',
          nextUser.displayName || 'Account'
        );
        setProfile(ensured);
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Unable to load your profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;
  const profileReady = Boolean(profile);

  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;
    setDataLoading(true);
    let expensesLoaded = false;
    let limitsLoaded = false;

    const markLoaded = () => {
      if (expensesLoaded && limitsLoaded) {
        setDataLoading(false);
      }
    };

    const unsubExpenses = subscribeExpenses(
      uid,
      (items) => {
        setExpenses(items);
        expensesLoaded = true;
        markLoaded();
      },
      (err) => {
        setDataError(err.message);
        setDataLoading(false);
      }
    );

    const unsubLimits = subscribeDailyLimits(
      uid,
      (items) => {
        setDailyLimits(items);
        limitsLoaded = true;
        markLoaded();
      },
      (err) => {
        setDataError(err.message);
        setDataLoading(false);
      }
    );

    return () => {
      unsubExpenses();
      unsubLimits();
    };
  }, [authReady, uid, profileReady]);

  const customLimitsMap = useMemo(() => {
    const map = new Map<string, DailyLimitRecord>();
    dailyLimits.forEach((d) => map.set(d.date, d));
    return map;
  }, [dailyLimits]);

  const currency: CurrencyCode = profile?.currency ?? 'USD';
  const defaultDailyLimit: number = profile?.defaultDailyLimit ?? 50;

  const handleSignIn = async () => {
    setSignInError(null);
    setSignInLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setSignInError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.'
      );
    } finally {
      setSignInLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const openAddModal = useCallback(
    (dateKey?: string) => {
      setEditingExpense(null);
      setExpenseModalDate(dateKey || selectedDate || getTodayKey());
      setExpenseModalOpen(true);
    },
    [selectedDate]
  );

  const openEditModal = useCallback((expense: ExpenseRecord) => {
    setEditingExpense(expense);
    setExpenseModalDate(expense.date);
    setExpenseModalOpen(true);
  }, []);

  const handleSaveExpense = useCallback(
    async (input: ExpenseInput, existingId?: string) => {
      if (!uid) return;

      // Evaluate before/after daily spending status to fire warning (80%) or exceeded alert
      const existingOthers = expenses
        .filter((e) => e.date === input.date && e.id !== existingId)
        .reduce((sum, e) => sum + e.amount, 0);
      const limitMeta = getEffectiveLimit(input.date, defaultDailyLimit, customLimitsMap);
      const beforeTotal = expenses
        .filter((e) => e.date === input.date)
        .reduce((sum, e) => sum + e.amount, 0);
      const beforeEval = evaluateBudgetStatus(beforeTotal, limitMeta.amount);
      const afterTotal = Number((existingOthers + input.amount).toFixed(2));
      const afterEval = evaluateBudgetStatus(afterTotal, limitMeta.amount);

      if (existingId) {
        await updateExpense(uid, existingId, input);
      } else {
        await createExpense(uid, input);
      }

      setSelectedDate(input.date);

      // Show immediate alert modal when exceeding limit or newly crossing 80% warning
      if (afterEval.status === 'exceeded') {
        setAlertEvent({
          id: `${Date.now()}`,
          date: input.date,
          status: 'exceeded',
          spent: afterTotal,
          limit: limitMeta.amount,
          ratio: afterEval.ratio,
          triggerTitle: input.title,
        });
      } else if (afterEval.status === 'warning' && beforeEval.status === 'safe') {
        setAlertEvent({
          id: `${Date.now()}`,
          date: input.date,
          status: 'warning',
          spent: afterTotal,
          limit: limitMeta.amount,
          ratio: afterEval.ratio,
          triggerTitle: input.title,
        });
      }
    },
    [uid, expenses, defaultDailyLimit, customLimitsMap]
  );

  const handleDeleteExpense = useCallback(
    async (expense: ExpenseRecord) => {
      if (!uid) return;
      await removeExpense(uid, expense.id);
    },
    [uid]
  );

  const handleSaveDailyLimit = useCallback(
    async (dateKey: string, limitAmount: number, note: string) => {
      if (!uid) return;
      await upsertDailyLimit(uid, dateKey, limitAmount, note, customLimitsMap.has(dateKey));
    },
    [uid, customLimitsMap]
  );

  const handleResetDailyLimit = useCallback(
    async (dateKey: string) => {
      if (!uid || !customLimitsMap.has(dateKey)) return;
      await deleteDailyLimit(uid, dateKey);
    },
    [uid, customLimitsMap]
  );

  const handleUpdateDefaults = useCallback(
    async (updates: { defaultDailyLimit?: number; currency?: CurrencyCode; displayName?: string }) => {
      if (!uid) return;
      await updateUserPreferences(uid, updates);
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    },
    [uid]
  );

  const handleLoadSamples = useCallback(async () => {
    if (!uid) return;
    await loadSampleExpenses(uid, defaultDailyLimit);
  }, [uid, defaultDailyLimit]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <p className="text-sm text-[#64748B]">Loading DayLedger...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInScreen
        onSignIn={handleSignIn}
        error={signInError}
        loading={signInLoading}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[240px] md:shrink-0 bg-white border-r border-[#E5E7EB] flex-col sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E5E7EB]">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            DayLedger
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F1F5F9] text-[#0F172A]'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F766E]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E7EB]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A] truncate">
                {profile?.displayName || user.displayName || 'Account'}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        {/* Top Bar (strict single row, breadcrumbs + 1 primary CTA) */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-xs border-b border-[#E5E7EB] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-display font-bold text-[#0F172A] md:hidden whitespace-nowrap">
              DayLedger
            </span>
            <span className="hidden md:inline text-[#64748B] whitespace-nowrap">DayLedger</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">/</span>
            <span className="font-medium text-[#0F172A] truncate whitespace-nowrap">
              {VIEW_TITLES[activeView]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-1.5 px-3.5 md:px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add expense</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 md:px-8 py-6 md:py-8">
          {dataError && (
            <div
              role="alert"
              className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#991B1B]"
            >
              {dataError}
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              expenses={expenses}
              defaultDailyLimit={defaultDailyLimit}
              customLimitsMap={customLimitsMap}
              currency={currency}
              loading={dataLoading}
              onOpenAdd={openAddModal}
              onEditExpense={openEditModal}
              onDeleteExpense={handleDeleteExpense}
              onSaveDailyLimit={handleSaveDailyLimit}
              onResetDailyLimit={handleResetDailyLimit}
              onLoadSamples={handleLoadSamples}
              onGoToLimits={() => setActiveView('limits')}
              onGoToExpenses={() => setActiveView('expenses')}
            />
          )}

          {activeView === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              currency={currency}
              loading={dataLoading}
              onOpenAdd={() => openAddModal()}
              onEditExpense={openEditModal}
              onDeleteExpense={handleDeleteExpense}
            />
          )}

          {activeView === 'limits' && profile && (
            <DailyLimitsView
              profile={profile}
              expenses={expenses}
              customLimitsMap={customLimitsMap}
              currency={currency}
              onUpdateDefaults={handleUpdateDefaults}
              onSaveDailyLimit={handleSaveDailyLimit}
              onResetDailyLimit={handleResetDailyLimit}
            />
          )}

          {activeView === 'insights' && (
            <InsightsView
              expenses={expenses}
              defaultDailyLimit={defaultDailyLimit}
              customLimitsMap={customLimitsMap}
              currency={currency}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-[#E5E7EB] grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#0F766E]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate">{item.label === 'Daily Limits' ? 'Limits' : item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ExpenseModal
        open={expenseModalOpen}
        defaultDate={expenseModalDate}
        editingExpense={editingExpense}
        expenses={expenses}
        defaultDailyLimit={defaultDailyLimit}
        customLimitsMap={customLimitsMap}
        currency={currency}
        onClose={() => setExpenseModalOpen(false)}
        onSave={handleSaveExpense}
      />

      <BudgetAlertModal
        alert={alertEvent}
        currency={currency}
        onDismiss={() => setAlertEvent(null)}
        onReviewLimits={() => setActiveView('limits')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardApp />
    </ErrorBoundary>
  );
}
