import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Clock,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { formatDistance, formatWalkingTime } from '@/navigation/geo';
import type {
  RouteProgress,
  VoiceLanguage,
  WalkingRoute,
  WalkingStep,
} from '@/navigation/types';
import {
  getLocalizedStepInstruction,
  VOICE_LANGUAGE_OPTIONS,
} from '@/navigation/voice-guidance';

interface NavigationGuidancePanelProps {
  route: WalkingRoute | null;
  routeMessage: string;
  isRequestingRoute: boolean;
  navigationActive: boolean;
  isArrived: boolean;
  isRerouting: boolean;
  navigationNotice: string;
  progress: RouteProgress | null;
  hasUserPosition: boolean;
  voiceLanguage: VoiceLanguage;
  voiceMuted: boolean;
  voiceSupported: boolean;
  onVoiceLanguageChange: (language: VoiceLanguage) => void;
  onToggleVoice: () => void;
  onStartNavigation: () => void;
  onStopNavigation: () => void;
  onClearRoute: () => void;
}

function StepIcon({ step }: { step: WalkingStep }) {
  const type = step.maneuverType.toLowerCase();
  const modifier = (step.maneuverModifier ?? '').toLowerCase();
  if (type === 'arrive') return <Flag className="h-4 w-4" aria-hidden="true" />;
  if (
    modifier.includes('uturn') ||
    type === 'roundabout' ||
    type === 'rotary' ||
    type === 'roundabout turn' ||
    type === 'exit roundabout' ||
    type === 'exit rotary'
  ) {
    return <RotateCcw className="h-4 w-4" aria-hidden="true" />;
  }
  if (modifier.includes('left')) return <CornerUpLeft className="h-4 w-4" aria-hidden="true" />;
  if (modifier.includes('right')) return <CornerUpRight className="h-4 w-4" aria-hidden="true" />;
  return <ArrowUp className="h-4 w-4" aria-hidden="true" />;
}

export function NavigationGuidancePanel({
  route,
  routeMessage,
  isRequestingRoute,
  navigationActive,
  isArrived,
  isRerouting,
  navigationNotice,
  progress,
  hasUserPosition,
  voiceLanguage,
  voiceMuted,
  voiceSupported,
  onVoiceLanguageChange,
  onToggleVoice,
  onStartNavigation,
  onStopNavigation,
  onClearRoute,
}: NavigationGuidancePanelProps) {
  const { lang } = useLanguage();

  if (!route && !isRequestingRoute && !routeMessage) return null;

  const sourceLabel =
    route?.source === 'campus-graph'
      ? 'Verified CampusWay pedestrian graph'
      : 'Mapbox walking directions';
  const subtitle = route
    ? `${route.destinationName ? `To ${route.destinationName} · ` : ''}${sourceLabel}`
    : 'Mapbox walking directions with verified campus fallback';
  const percentage = progress ? Math.round(progress.progressFraction * 100) : 0;
  const activeStep = progress?.nextStep ?? progress?.currentStep ?? route?.steps[0] ?? null;
  const activeDistance = progress
    ? progress.nextStep
      ? progress.distanceToNextStepMeters
      : progress.remainingDistanceMeters
    : null;
  const positiveNotice =
    navigationNotice.startsWith('Route updated') ||
    navigationNotice.startsWith('Arrived');
  const noticeTone =
    isRerouting || positiveNotice
      ? 'border-teal-200 bg-teal-50 text-teal-900'
      : 'border-amber-200 bg-amber-50 text-amber-900';

  return (
    <section
      className="rounded-2xl border border-navy-100 bg-white p-5 shadow-card"
      aria-labelledby="walking-guidance-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Navigation className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="walking-guidance-title" className="text-base font-semibold text-navy-900">
              Walking guidance
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-navy-500">{subtitle}</p>
          </div>
        </div>
        {route && (
          <button
            type="button"
            onClick={onClearRoute}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-navy-500 transition hover:bg-navy-50 hover:text-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear route
          </button>
        )}
      </div>

      {isRequestingRoute && !route && (
        <div
          className="mt-4 flex items-center gap-3 rounded-xl border border-navy-100 bg-navy-50 p-4 text-sm text-navy-600"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-700" aria-hidden="true" />
          Finding a walking route and turn-by-turn directions…
        </div>
      )}

      {!isRequestingRoute && !route && routeMessage && (
        <div
          className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{routeMessage}</p>
        </div>
      )}

      {route && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-navy-600">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
              {formatWalkingTime(route.durationSeconds)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-teal-700" aria-hidden="true" />
              {formatDistance(route.distanceMeters)}
            </span>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800">
              {route.source === 'campus-graph' ? 'Verified graph route' : 'Mapbox walking'}
            </span>
          </div>

          {route.source === 'campus-graph' && routeMessage && (
            <p className="mt-3 rounded-xl border border-navy-100 bg-navy-50 px-3 py-2 text-xs leading-relaxed text-navy-600">
              {routeMessage}
            </p>
          )}

          {isArrived && (
            <div
              className="mt-4 flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-teal-900"
              role="status"
              aria-live="polite"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">You have arrived</p>
                <p className="mt-0.5 text-sm leading-relaxed text-teal-800">
                  {navigationNotice || `Arrived at ${route.destinationName ?? 'your destination'}.`}
                </p>
              </div>
            </div>
          )}

          {navigationActive && (
            <div className="mt-4 rounded-2xl bg-navy-900 p-4 text-navy-50 shadow-card">
              {progress ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-medium uppercase tracking-widest text-teal-300">
                      Navigating
                    </p>
                    <p className="text-xs text-navy-200">{percentage}% complete</p>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-navy-700"
                    role="progressbar"
                    aria-label="Route progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percentage}
                  >
                    <div
                      className="h-full rounded-full bg-teal-400 transition-[width] duration-500 ease-out"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-navy-200">
                    <span>{formatDistance(progress.remainingDistanceMeters)} remaining</span>
                    <span>{formatWalkingTime(progress.remainingDurationSeconds)} left</span>
                  </div>
                  {activeStep && (
                    <div className="mt-4 rounded-xl border border-navy-700 bg-navy-800 p-3">
                      <p className="text-xs font-medium uppercase tracking-widest text-teal-300">
                        {progress.nextStep ? 'Next' : 'Continue'}
                      </p>
                      <p className="mt-1 text-lg font-semibold leading-snug text-balance">
                        {getLocalizedStepInstruction(activeStep, lang)}
                      </p>
                      {activeDistance !== null && (
                        <p className="mt-1 text-sm text-navy-200">
                          in {formatDistance(activeDistance)}
                        </p>
                      )}
                    </div>
                  )}
                  {progress.nextStep && (
                    <p className="mt-3 text-xs leading-relaxed text-navy-200">
                      Now: {getLocalizedStepInstruction(progress.currentStep, lang)}
                    </p>
                  )}
                </>
              ) : (
                <div className="flex items-start gap-3">
                  <Loader2
                    className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-teal-300"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium">Waiting for live GPS…</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-navy-200">
                      Allow location access and keep this page open while you walk.
                    </p>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onStopNavigation}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-100 px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-navy-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Stop navigation
              </button>
            </div>
          )}

          {navigationNotice && navigationActive && (
            <div
              className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-sm leading-relaxed ${noticeTone}`}
              role="status"
              aria-live="polite"
            >
              {isRerouting && (
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              )}
              <p>{navigationNotice}</p>
            </div>
          )}

          {!navigationActive && (
            <>
              <button
                type="button"
                onClick={onStartNavigation}
                disabled={!route}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-teal-50 transition hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                {isArrived ? 'Navigate again' : 'Start live navigation'}
              </button>
              <p className="mt-2 text-xs leading-relaxed text-navy-500">
                {hasUserPosition
                  ? 'Uses live GPS, moves the map with you, announces turns, detects arrival, and recalculates if you leave the route.'
                  : 'Starts live GPS tracking when you begin, then follows your position and announces turns as you walk.'}
              </p>
            </>
          )}

          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-navy-100 bg-navy-50 p-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">
                Voice guidance
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleVoice}
                  disabled={!voiceSupported}
                  aria-pressed={!voiceMuted}
                  className="inline-flex items-center gap-2 rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm font-medium text-navy-800 transition hover:border-teal-300 hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {voiceMuted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  {voiceMuted ? 'Unmute voice' : 'Mute voice'}
                </button>
                <label htmlFor="voice-guidance-language" className="sr-only">
                  Voice guidance language
                </label>
                <select
                  id="voice-guidance-language"
                  value={voiceLanguage}
                  onChange={(event) =>
                    onVoiceLanguageChange(event.target.value as VoiceLanguage)
                  }
                  disabled={!voiceSupported}
                  className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm font-medium text-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {VOICE_LANGUAGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value} lang={option.locale}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              {!voiceSupported && (
                <p className="mt-2 text-xs text-amber-700">
                  Voice guidance is not supported in this browser.
                </p>
              )}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-navy-500">
              Turn prompts play in English, <span lang="hi">हिंदी</span>, or{' '}
              <span lang="kn">ಕನ್ನಡ</span> using your device&apos;s speech voices.
            </p>
          </div>

          <div className="mt-4">
            <h3 className="text-sm font-semibold text-navy-900">Turn-by-turn directions</h3>
            <ol className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto pr-1">
              {route.steps.map((step, index) => {
                const isCurrent =
                  navigationActive &&
                  Boolean(progress) &&
                  index === progress?.currentStepIndex;
                const isNext =
                  navigationActive &&
                  Boolean(progress) &&
                  progress?.nextStepIndex === index;
                return (
                  <li
                    key={step.id}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`flex items-start gap-3 rounded-lg px-3 py-2 text-sm ${
                      isCurrent
                        ? 'bg-teal-50 text-teal-900'
                        : isNext
                          ? 'bg-navy-50 text-navy-900'
                          : 'text-navy-700'
                    }`}
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-navy-200 bg-white text-navy-600">
                      <StepIcon step={step} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium leading-snug">
                        {getLocalizedStepInstruction(step, lang)}
                      </span>
                      {step.distanceMeters > 0 && (
                        <span className="mt-0.5 block text-xs text-navy-500">
                          {formatDistance(step.distanceMeters)}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
