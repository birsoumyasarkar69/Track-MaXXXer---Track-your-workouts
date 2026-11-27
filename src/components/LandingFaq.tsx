import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

const FAQ_ITEMS = [
  {
    q: 'Do I need an account to start tracking?',
    a: 'No. You can launch straight into Guest mode with zero signup to test logging, rankings, and the rest timer in your browser. Whenever you want multi-device cloud sync and persistent history, sign in with Google in one tap.',
  },
  {
    q: 'How does Track MaXXXer learn my workout routine?',
    a: 'Every time you upload a workout, Track MaXXXer records which movements you choose and what weekday you train each muscle group, weighted with a 21-day recency decay. Over time, your go-to lifts rise straight to the top without manual folders.',
  },
  {
    q: 'How does the Draft stage work before saving to History?',
    a: 'During a session you log sets into an editable Draft. You can adjust sets, reps, weights, RPE intensity, notes, and exact AM/PM timestamps—even across multiple workouts in the same day—before tapping Upload workout.',
  },
  {
    q: 'Does it support bodyweight exercises and long rest timers?',
    a: 'Yes. Bodyweight exercises display cleanly as Bodyweight with an optional toggle to add extra belt or vest weight, and the built-in Rest Timer includes a 1-to-10 minute slider with quick 1m, 3m, 5m, and 10m presets.',
  },
  {
    q: 'What happens to my workout history after 60 days?',
    a: 'Uploaded workout logs expire automatically after 60 days to keep your account fast and lean. Your learned exercise rankings and all-time Personal Records remain intact, and you can export your full history to CSV at any time.',
  },
  {
    q: 'Is my workout data private?',
    a: 'Yes. In Guest mode everything stays locally in memory during your session. When signed in with Google, your drafts, logs, schedules, and custom exercises are stored under your personal account rules and only accessible to you.',
  },
] as const;

export function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="py-20 sm:py-28 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.12]"
    >
      <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left title column */}
        <div className="lg:col-span-4 space-y-3">
          <h2
            id="faq-heading"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight text-balance"
          >
            Frequently asked questions
          </h2>
          <p className="text-sm text-[#A0A0A8] leading-relaxed">
            Everything you need to know about logging sets, smart rankings, and keeping your data.
          </p>
        </div>

        {/* Right accordion column */}
        <div className="lg:col-span-8 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            const btnId = `faq-trigger-${idx}`;
            return (
              <div
                key={item.q}
                className="glass-card glass-card-interactive overflow-hidden"
              >
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex((prev) => (prev === idx ? null : idx))}
                  className="w-full min-h-[56px] px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white/70"
                >
                  <span className="text-sm sm:text-base font-semibold text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-white' : 'text-[#A0A0A8]'
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className="px-5 pb-5 text-sm text-[#D0D0D8] leading-relaxed border-t border-white/[0.1] pt-3"
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
