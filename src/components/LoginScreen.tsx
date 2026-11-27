import { ArrowLeft, Dumbbell, Lock, LogIn, TrendingUp, Zap } from 'lucide-react';

interface LoginScreenProps {
  onGoogleSignIn: () => void;
  onContinueGuest: () => void;
  onBackToLanding?: () => void;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export function LoginScreen({
  onGoogleSignIn,
  onContinueGuest,
  onBackToLanding,
  isSigningIn,
  errorMessage,
}: LoginScreenProps) {
  return (
    <div className="min-h-screen w-full bg-[#F7F7F9] text-[#0A0A0B] [color-scheme:light] flex flex-col justify-center px-4 py-10">
      <div className="max-w-5xl w-full mx-auto grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        {/* Left editorial pitch */}
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white border border-black/[0.10] shadow-xs flex items-center justify-center shrink-0">
                <Dumbbell className="w-5 h-5 text-[#0A0A0B]" aria-hidden="true" />
              </div>
              <span className="text-2xl font-wordmark uppercase tracking-[0.02em] text-[#0A0A0B]">
                Track Ma<span className="text-[#6E6E77]">XXX</span>er
              </span>
            </div>

            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-[#EFEFF2] text-[#0A0A0B] border border-black/[0.12] hover:border-black/[0.26] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to overview
              </button>
            )}
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0A0A0B] leading-[1.1] text-balance">
            Log a full workout in under 30 seconds.
          </h1>

          <p className="text-base sm:text-lg text-[#4A4A52] leading-relaxed max-w-xl">
            Built for the gym floor. Your exercise list adapts to your weekday habits, remembers
            your last sets, and keeps logging effortless with one hand.
          </p>

          <div className="grid sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-white border border-black/[0.10] hover:border-black/[0.22] transition-colors space-y-1.5">
              <Zap className="w-5 h-5 text-[#0A0A0B]" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#0A0A0B]">
                200+ Exercises
              </div>
              <p className="text-xs text-[#52525B]">
                Fuzzy search and one-tap copy from your last session.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-black/[0.10] hover:border-black/[0.22] transition-colors space-y-1.5">
              <TrendingUp className="w-5 h-5 text-[#0A0A0B]" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#0A0A0B]">
                Smart Ranking
              </div>
              <p className="text-xs text-[#52525B]">
                Learns your weekday split and recent favorites automatically.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-black/[0.10] hover:border-black/[0.22] transition-colors space-y-1.5">
              <Lock className="w-5 h-5 text-[#0A0A0B]" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#0A0A0B]">
                Private Sync
              </div>
              <p className="text-xs text-[#52525B]">
                Cloud sync with 60-day history expiry and CSV export.
              </p>
            </div>
          </div>
        </div>

        {/* Right auth card */}
        <div className="rounded-2xl bg-white border border-black/[0.10] shadow-[0_12px_36px_rgba(10,10,11,0.06)] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold tracking-tight text-[#0A0A0B]">
              Start your session
            </h2>
            <p className="text-sm text-[#4A4A52]">
              Sign in to sync drafts, history, and learned ranking across devices, or try right away
              as a guest.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#0A0A0B] hover:bg-[#1C1C22] text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-[0_6px_20px_rgba(10,10,11,0.16)] transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              {isSigningIn ? 'Signing in...' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={onContinueGuest}
              disabled={isSigningIn}
              className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#F1F1F4] hover:bg-[#E6E6EB] text-[#0A0A0B] border border-black/[0.14] hover:border-black/[0.26] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Continue as Guest
            </button>
          </div>

          <div className="pt-3 border-t border-black/[0.08] text-xs text-[#52525B] space-y-1.5 leading-relaxed">
            <p>
              <strong className="text-[#0A0A0B] font-semibold">Guest mode:</strong> Runs in memory only
              for this session. Nothing is saved if you refresh or close the tab.
            </p>
            <p>
              <strong className="text-[#0A0A0B] font-semibold">Google account:</strong> Uploaded logs
              expire automatically after 60 days, while your personalized ranking counters stay
              intact.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
