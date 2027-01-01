import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownUp, LocateFixed, MapPin, Navigation, Search, RotateCcw, X } from 'lucide-react';
import CampusMap from '@/components/CampusMapLoader';
import { NavigationGuidancePanel } from '@/components/NavigationGuidancePanel';
import { CAMPUSWAY_CATEGORIES, CAMPUSWAY_LOCATIONS, getCampuswayCategoryName, getCampuswayLocation } from '@/data/campusway-navigation';
import { createCampusSearchPlaces, resolveCampusLocations } from '@/data/location-search';
import { useLanguage } from '@/i18n/LanguageContext';
import type { VoiceLanguage } from '@/navigation/types';
import { useGeolocationWatch } from '@/navigation/useGeolocationWatch';
import { useVoiceGuidance } from '@/navigation/useVoiceGuidance';
import { useWalkingNavigation } from '@/navigation/useWalkingNavigation';

const CURRENT_LOCATION = '__current_location__';

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const destination = getCampuswayLocation(searchParams.get('destination'));
  const [originId, setOriginId] = useState('main-gate');
  const [query, setQuery] = useState('');
  const [showTrace, setShowTrace] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [recenterToken, setRecenterToken] = useState(0);
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>(lang);
  const [voiceMuted, setVoiceMuted] = useState(false);

  useEffect(() => {
    setVoiceLanguage(lang);
  }, [lang]);

  const places = useMemo(() => createCampusSearchPlaces(), []);
  const searchMatches = useMemo(() => resolveCampusLocations(query, places), [places, query]);
  const mappedLocations = useMemo(
    () => CAMPUSWAY_LOCATIONS.filter((location) => location.latitude !== null && location.longitude !== null),
    []
  );
  const visibleLocations = CAMPUSWAY_LOCATIONS.filter((location) => {
    const matchesCategory = !categoryFilter || location.category === categoryFilter;
    return matchesCategory && (!query.trim() || searchMatches.some((match) => match.place.id === location.id));
  });
  const origin = originId === CURRENT_LOCATION ? undefined : getCampuswayLocation(originId);
  const originIsCurrentLocation = originId === CURRENT_LOCATION;

  const {
    position: userPosition,
    error: locationError,
    isWatching,
    startWatch,
    toggleWatch,
  } = useGeolocationWatch();
  const {
    isSupported: voiceSupported,
    speak,
    stop: stopSpeaking,
  } = useVoiceGuidance(voiceLanguage, voiceMuted);
  const nav = useWalkingNavigation({
    destination,
    originLocation: origin,
    originIsCurrentLocation,
    userPosition,
    voiceLanguage,
    voiceMuted,
    speak,
    stopSpeaking,
    ensureGps: startWatch,
  });

  const { navigationActive, stopNavigation } = nav;
  useEffect(() => {
    if (navigationActive && locationError) stopNavigation();
  }, [locationError, navigationActive, stopNavigation]);

  const setDestination = (locationId?: string) => {
    const next = new URLSearchParams(searchParams);
    if (locationId) next.set('destination', locationId);
    else next.delete('destination');
    setSearchParams(next, { replace: true });
  };

  const selectSearchResult = (locationId: string) => {
    setDestination(locationId);
    setQuery('');
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (searchMatches[0]) selectSearchResult(searchMatches[0].place.id);
  };

  const handleToggleGps = () => {
    if (isWatching && nav.navigationActive) nav.stopNavigation();
    toggleWatch();
  };

  const handleResetPlanner = () => {
    setDestination();
    setOriginId('main-gate');
    setQuery('');
    setCategoryFilter(null);
    nav.clearRoute();
  };

  return (
    <>
      <section className="border-b border-navy-100 bg-navy-50/60">
        <div className="page-shell py-9 lg:py-11">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">RNSIT · Bengaluru</p>
          <h1 className="section-title mt-2">{t('explore.title')}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-600 sm:text-base">
            {t('explore.subtitle')}
          </p>
        </div>
      </section>

      <section className="page-shell grid gap-6 py-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 lg:py-10">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-navy-800">Campus map &amp; walking directions</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-navy-600" aria-label="Map legend">
              <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-full bg-teal-600" /> Campus point</span>
              <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 rounded-full bg-teal-700" /> Walking route</span>
              <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed border-amber-600" /> Provisional survey trace — not routed</span>
            </div>
          </div>

          <div className="h-[430px] overflow-hidden rounded-2xl border border-navy-100 bg-navy-50 shadow-card sm:h-[560px]">
            <CampusMap
              locations={CAMPUSWAY_LOCATIONS}
              highlightedId={destination?.id}
              selectedStartId={originId === CURRENT_LOCATION ? null : originId}
              userLocation={userPosition?.coordinate ?? null}
              userHeadingDegrees={userPosition?.headingDegrees ?? null}
              route={nav.route?.coordinates ?? null}
              routeSource={nav.route?.source ?? null}
              navigationActive={nav.navigationActive}
              showSurveyTrace={showTrace}
              recenterToken={recenterToken}
              onSelectSurveyLocation={(location) => setDestination(location.id)}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-100 bg-white px-4 py-3">
            <label className="inline-flex items-center gap-2 text-sm text-navy-700">
              <input type="checkbox" checked={showTrace} onChange={(event) => setShowTrace(event.target.checked)} className="size-4 accent-amber-600" />
              Show provisional survey trace
            </label>
            <p className="max-w-2xl text-xs leading-relaxed text-navy-500">
              The recorded walk stays visible as an unverified trace and is never turned into a route. Routing uses Mapbox walking directions or the existing verified CampusWay pedestrian graph only.
            </p>
          </div>

          {destination && (
            <section className="mt-4 flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4" aria-live="polite">
              <MapPin size={18} className="mt-0.5 shrink-0 text-teal-700" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-navy-900">{destination.name}</p>
                <p className="mt-1 text-sm text-navy-700">{destination.category}</p>
                <p className="mt-2 text-xs leading-relaxed text-navy-600">
                  {destination.latitude === null
                    ? destination.planDescription ?? 'This destination is named on the campus plan, but no GPS point was supplied.'
                    : 'This pin is based on a surveyed waypoint. The exact entrance has not been field-verified.'}
                </p>
              </div>
              <button type="button" onClick={() => setDestination()} className="rounded-full p-1.5 text-navy-500 hover:bg-teal-100" aria-label="Clear destination">
                <X size={16} />
              </button>
            </section>
          )}

          <div className="mt-4">
            <NavigationGuidancePanel
              route={nav.route}
              routeMessage={nav.routeMessage}
              isRequestingRoute={nav.isRequestingRoute}
              navigationActive={nav.navigationActive}
              isArrived={nav.isArrived}
              isRerouting={nav.isRerouting}
              navigationNotice={nav.navigationNotice}
              progress={nav.progress}
              hasUserPosition={Boolean(userPosition)}
              voiceLanguage={voiceLanguage}
              voiceMuted={voiceMuted}
              voiceSupported={voiceSupported}
              onVoiceLanguageChange={setVoiceLanguage}
              onToggleVoice={() => setVoiceMuted((current) => !current)}
              onStartNavigation={nav.startNavigation}
              onStopNavigation={nav.stopNavigation}
              onClearRoute={nav.clearRoute}
            />
          </div>
        </div>

        <aside className="flex flex-col gap-5">
          <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-card" aria-labelledby="campus-search-title">
            <h2 id="campus-search-title" className="text-sm font-semibold text-navy-900">{t('explore.search')}</h2>
            <p className="mt-1 text-xs leading-relaxed text-navy-500">Search common names or abbreviations; each result points to one canonical destination.</p>
            <div className="relative mt-3">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t('explore.searchPlaceholder')}
                className="input-field pl-10"
                aria-label="Search campus destinations"
              />
            </div>
            {query.trim() && (
              <ul className="mt-3 max-h-56 overflow-y-auto" aria-label="Search results">
                {searchMatches.map((match) => (
                  <li key={match.place.id} className="border-b border-navy-100 last:border-0">
                    <button type="button" onClick={() => selectSearchResult(match.place.id)} className={`w-full rounded-lg px-3 py-3 text-left transition hover:bg-teal-50 ${destination?.id === match.place.id ? 'bg-teal-50' : ''}`}>
                      {match.resolvedDestination && match.matchedAlias && match.matchedAlias.toLocaleLowerCase() !== match.resolvedDestination.toLocaleLowerCase() && (
                        <span className="block text-xs font-semibold text-teal-800">{match.matchedAlias} → {match.resolvedDestination}</span>
                      )}
                      <span className="block text-sm font-semibold text-navy-900">{match.place.name}</span>
                      <span className="mt-1 block text-xs text-navy-500">{match.place.kind === 'survey' ? 'Surveyed map point' : 'Named on campus plan · no GPS point'}</span>
                    </button>
                  </li>
                ))}
                {!searchMatches.length && <li className="px-3 py-4 text-sm text-navy-500">{t('explore.noResults')}</li>}
              </ul>
            )}
            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-navy-500">{t('explore.categories')}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {CAMPUSWAY_CATEGORIES.map((category) => (
                <button key={category} type="button" onClick={() => { setQuery(''); setCategoryFilter(categoryFilter === category ? null : category); }} aria-pressed={categoryFilter === category} className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${categoryFilter === category ? 'bg-teal-700 text-white' : 'bg-navy-50 text-navy-700 hover:bg-teal-50 hover:text-teal-800'}`}>
                  {getCampuswayCategoryName(category, lang)}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-card" aria-labelledby="route-planner-title">
            <h2 id="route-planner-title" className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <Navigation size={15} className="text-teal-600" aria-hidden="true" /> {t('explore.plan')}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-navy-600">
              Walking routes use Mapbox Directions (walking profile) when suitable for campus endpoints, then the existing verified CampusWay pedestrian graph. Unverified survey edges are never used for routing.
            </p>
            <label className="mt-4 block text-xs font-semibold text-navy-600" htmlFor="route-origin">Starting point</label>
            <select id="route-origin" value={originId} onChange={(event) => setOriginId(event.target.value)} className="input-field mt-2">
              <option value={CURRENT_LOCATION}>My current GPS location</option>
              {mappedLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </select>
            {originIsCurrentLocation && !userPosition && (
              <p className="mt-2 text-xs leading-relaxed text-navy-500">
                Turn on live GPS before requesting a route from your current position.
              </p>
            )}
            <div className="mt-4 flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-navy-600" htmlFor="route-destination">Destination</label>
              <button
                type="button"
                disabled={!destination || originId === CURRENT_LOCATION}
                onClick={() => {
                  if (!destination || !origin) return;
                  const nextOriginId = destination.id;
                  setDestination(origin.id);
                  setOriginId(nextOriginId);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-navy-300"
                aria-label="Swap starting point and destination"
                title={originId === CURRENT_LOCATION ? 'Choose a campus starting point to swap' : undefined}
              >
                <ArrowDownUp size={14} aria-hidden="true" /> Swap
              </button>
            </div>
            <select id="route-destination" value={destination?.id ?? ''} onChange={(event) => setDestination(event.target.value || undefined)} className="input-field mt-2">
              <option value="">Choose a destination</option>
              {CAMPUSWAY_LOCATIONS.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </select>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => { void nav.requestRoute(); }}
                disabled={!destination || nav.isRequestingRoute}
                className="min-w-0 flex-1 rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-navy-200 disabled:text-navy-500"
              >
                {nav.isRequestingRoute ? 'Finding walking route…' : 'Get walking route'}
              </button>
              <button type="button" onClick={handleResetPlanner} className="inline-flex items-center justify-center gap-2 rounded-xl border border-navy-200 px-3 py-3 text-sm font-semibold text-navy-700 transition hover:border-teal-400 hover:bg-teal-50" aria-label="Reset route planner">
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </button>
            </div>
            <div className="mt-5 border-t border-navy-100 pt-4">
              <button
                type="button"
                onClick={handleToggleGps}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${isWatching ? 'border-teal-400 bg-teal-50 text-teal-900 hover:bg-teal-100' : 'border-navy-200 text-navy-800 hover:border-teal-400 hover:bg-teal-50'}`}
              >
                <LocateFixed size={16} aria-hidden="true" />
                {isWatching ? 'Stop live GPS' : 'Use live GPS location'}
              </button>
              {isWatching && (
                <p className="mt-2 text-xs leading-relaxed text-teal-800" role="status">
                  {userPosition
                    ? `Live GPS active · ±${Math.round(userPosition.accuracyMeters)} m accuracy.`
                    : 'Waiting for a GPS fix…'}
                </p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-navy-500">Your position is requested only after you activate GPS and is kept in this browser session.</p>
              {userPosition && (
                <button type="button" onClick={() => setRecenterToken((current) => current + 1)} className="mt-2 w-full rounded-xl bg-navy-50 px-4 py-2.5 text-sm font-semibold text-navy-700 hover:bg-navy-100">
                  Recenter map on me
                </button>
              )}
              {locationError && <p className="mt-2 text-xs text-red-700" role="alert">{locationError}</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-card" aria-labelledby="campus-list-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="campus-list-title" className="text-sm font-semibold text-navy-900">Campus locations</h2>
              <span className="text-xs text-navy-500">{visibleLocations.length} destinations</span>
            </div>
            <ul className="mt-3 max-h-64 overflow-y-auto pr-1">
              {visibleLocations.map((location) => (
                <li key={location.id} className="border-b border-navy-100 last:border-0">
                  <button type="button" onClick={() => setDestination(location.id)} aria-pressed={destination?.id === location.id} className={`w-full rounded-lg px-3 py-3 text-left transition hover:bg-teal-50 ${destination?.id === location.id ? 'bg-teal-50' : ''}`}>
                    <span className="block text-sm font-medium text-navy-900">{location.name}</span>
                    <span className="mt-1 block text-xs text-navy-500">{location.latitude === null ? 'Campus plan name · no GPS point' : location.category}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </section>
    </>
  );
}
