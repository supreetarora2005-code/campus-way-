import { describe, expect, it } from 'vitest';
import {
  buildArrivalAnnouncement,
  buildNavigationStartAnnouncement,
  getSpokenDestinationName,
} from './voice-guidance';
import type { WalkingRoute, WalkingStep } from './types';

const step: WalkingStep = {
  id: 'step-0',
  instruction: 'Walk toward your destination',
  name: '',
  distanceMeters: 200,
  durationSeconds: 148,
  maneuverType: 'depart',
  maneuverModifier: null,
  exitNumber: null,
  location: [12.9, 77.5],
  geometry: [[12.9, 77.5]],
  startDistanceMeters: 0,
  startDurationSeconds: 0,
};

const route: WalkingRoute = {
  id: 'voice-route',
  source: 'mapbox',
  coordinates: [
    [12.9, 77.5],
    [12.901, 77.5],
  ],
  distanceMeters: 200,
  durationSeconds: 148,
  steps: [step],
  origin: [12.9, 77.5],
  destination: [12.901, 77.5],
};

describe('spoken destination names', () => {
  it('uses localized names for known destinations in Hindi and Kannada', () => {
    expect(getSpokenDestinationName({ id: 'library', name: 'Library' }, 'hi')).toBe('पुस्तकालय');
    expect(getSpokenDestinationName({ id: 'library', name: 'Library' }, 'kn')).toBe('ಗ್ರಂಥಾಲಯ');
    expect(getSpokenDestinationName({ id: 'library', name: 'Library' }, 'en')).toBe('Library');
  });

  it('returns null for destinations without a localized spoken name', () => {
    expect(getSpokenDestinationName({ id: 'unknown-place', name: 'Unknown Place' }, 'hi')).toBeNull();
    expect(getSpokenDestinationName({ name: 'Unknown Place' }, 'kn')).toBeNull();
  });

  it('avoids reading English destination names in Hindi start announcements', () => {
    const hindi = buildNavigationStartAnnouncement(
      route,
      { id: 'library', name: 'Library' },
      'hi'
    );
    expect(hindi).toContain('पुस्तकालय');
    expect(hindi).not.toContain('Library');

    const hindiUnknown = buildNavigationStartAnnouncement(
      route,
      { id: 'unknown-place', name: 'Unknown Place' },
      'hi'
    );
    expect(hindiUnknown).toContain('आपके गंतव्य');
    expect(hindiUnknown).not.toContain('Unknown Place');
  });

  it('avoids reading English destination names in Kannada start and arrival announcements', () => {
    const start = buildNavigationStartAnnouncement(
      route,
      { id: 'canteen', name: 'Canteen' },
      'kn'
    );
    expect(start).toContain('ಕ್ಯಾಂಟೀನ್');
    expect(start).not.toContain('Canteen');

    const arrival = buildArrivalAnnouncement(
      { id: 'unknown-place', name: 'Unknown Place' },
      'kn'
    );
    expect(arrival).toBe('ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನ ತಲುಪಿದ್ದೀರಿ.');
  });

  it('keeps the English destination name in English announcements', () => {
    expect(buildNavigationStartAnnouncement(route, { id: 'library', name: 'Library' }, 'en')).toContain(
      'Starting walking navigation to Library.'
    );
    expect(buildArrivalAnnouncement({ id: 'library', name: 'Library' }, 'en')).toBe(
      'You have arrived at Library.'
    );
  });
});
