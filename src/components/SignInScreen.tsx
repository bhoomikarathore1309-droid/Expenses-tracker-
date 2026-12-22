import { useState } from 'react';
import { ArrowRight, BookOpen, ShieldCheck, SlidersHorizontal, AlertTriangle } from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
  loading: boolean;
}

export function SignInScreen({ onSignIn, error, loading }: SignInScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          DayLedger
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[#64748B]">
          <a href="#controls" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Daily limits
          </a>
          <a href="#warnings" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Warnings
          </a>
          <a href="#privacy" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Privacy
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={loading}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 md:px-10 py-10 md:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1 className="font-display text-[clamp(2.15rem,4vw,3.35rem)] font-semibold tracking-tight text-[#0F172A] leading-[1.08] [text-wrap:balance] mb-5">
              Keep every day within the budget you set.
            </h1>
            <p className="text-[15px] md:text-base text-[#475569] leading-relaxed max-w-[54ch] mb-8">
              Log everyday purchases in seconds, set custom daily spending limits, and receive clear warnings at 80% before small impulse buys turn into overspending.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#64748B]">
                Synced privately to your Google account
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 flex items-start gap-2.5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-8 mt-4 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div id="controls">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] mb-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>Daily caps</span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Set a default daily limit or override specific dates as needed.
                </p>
              </div>
              <div id="warnings">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>80% warnings</span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Visual warnings at 80% and immediate alerts if you cross your cap.
                </p>
              </div>
              <div id="privacy">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>Private ledger</span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Your expenses and budgets are visible only when you are signed in.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[340px] lg:min-h-[520px] rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#E8ECEF]">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/ledger_hero_desk_1797922670435.jpg"
                  alt="Minimalist linen-bound ledger notebook, matte black pen, espresso cup, and calculator on a pale gray stone desk"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
                  <BookOpen className="w-10 h-10 mb-3 text-slate-400" />
                  <p className="text-sm font-medium text-slate-700">DayLedger personal expense book</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/65 via-black/25 to-transparent flex items-end p-6">
                <p className="text-xs text-white/95 font-medium">
                  Calm daily visibility · Built to curb unplanned spending
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
