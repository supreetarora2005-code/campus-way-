import type { VoiceLanguage, WalkingRoute, WalkingStep } from './types';

type ActionKey =
  | 'depart'
  | 'straight'
  | 'left'
  | 'right'
  | 'slight-left'
  | 'slight-right'
  | 'sharp-left'
  | 'sharp-right'
  | 'uturn'
  | 'roundabout'
  | 'merge'
  | 'ramp'
  | 'arrive';

export const VOICE_LANGUAGE_OPTIONS: Array<{ value: VoiceLanguage; label: string; locale: string }> = [
  { value: 'en', label: 'English', locale: 'en-IN' },
  { value: 'hi', label: 'हिंदी', locale: 'hi-IN' },
  { value: 'kn', label: 'ಕನ್ನಡ', locale: 'kn-IN' },
];

export function getSpeechLocale(language: VoiceLanguage): string {
  return VOICE_LANGUAGE_OPTIONS.find((option) => option.value === language)?.locale ?? 'en-IN';
}

function actionKey(step: WalkingStep): ActionKey {
  const type = step.maneuverType.toLowerCase();
  const modifier = (step.maneuverModifier ?? '').toLowerCase();

  if (type === 'depart') return 'depart';
  if (type === 'arrive') return 'arrive';
  if (
    type === 'roundabout' ||
    type === 'rotary' ||
    type === 'roundabout turn' ||
    type === 'exit roundabout' ||
    type === 'exit rotary'
  ) {
    return 'roundabout';
  }
  if (type === 'merge') return 'merge';
  if (type === 'ramp') return 'ramp';
  if (type === 'fork') {
    if (modifier.includes('left')) return 'slight-left';
    if (modifier.includes('right')) return 'slight-right';
  }
  if (modifier.includes('uturn') || modifier.includes('u-turn')) return 'uturn';
  if (modifier.includes('sharp left')) return 'sharp-left';
  if (modifier.includes('sharp right')) return 'sharp-right';
  if (modifier.includes('slight left')) return 'slight-left';
  if (modifier.includes('slight right')) return 'slight-right';
  if (modifier.includes('left')) return 'left';
  if (modifier.includes('right')) return 'right';
  return 'straight';
}

function localizedAction(step: WalkingStep, language: VoiceLanguage): string {
  const action = actionKey(step);
  const road = step.name.trim();
  const hasRoad = road.length > 0 && !/^\d+$/.test(road);
  const exit = step.exitNumber;

  if (language === 'hi') {
    switch (action) {
      case 'depart':
        return hasRoad ? `${road} की ओर चलना शुरू करें` : 'गंतव्य की ओर चलना शुरू करें';
      case 'left':
        return hasRoad ? `बाएं मुड़ें, ${road} पर` : 'बाएं मुड़ें';
      case 'right':
        return hasRoad ? `दाएं मुड़ें, ${road} पर` : 'दाएं मुड़ें';
      case 'slight-left':
        return hasRoad ? `थोड़ा बाएं मुड़ें, ${road} पर` : 'थोड़ा बाएं मुड़ें';
      case 'slight-right':
        return hasRoad ? `थोड़ा दाएं मुड़ें, ${road} पर` : 'थोड़ा दाएं मुड़ें';
      case 'sharp-left':
        return hasRoad ? `तेज़ी से बाएं मुड़ें, ${road} पर` : 'तेज़ी से बाएं मुड़ें';
      case 'sharp-right':
        return hasRoad ? `तेज़ी से दाएं मुड़ें, ${road} पर` : 'तेज़ी से दाएं मुड़ें';
      case 'uturn':
        return 'यू-टर्न लें';
      case 'roundabout':
        if (exit) return `गोल चक्कर पर जाएं और ${exit} नंबर निकास लें`;
        return 'गोल चक्कर पर जाएं';
      case 'merge':
        return hasRoad ? `${road} पर मर्ज करें` : 'मर्ज करें';
      case 'ramp':
        return hasRoad ? `रैंप लें, ${road} पर` : 'रैंप लें';
      case 'arrive':
        return 'अपने गंतव्य पर पहुंचें';
      default:
        return hasRoad ? `सीधे चलते रहें, ${road} पर` : 'सीधे चलते रहें';
    }
  }

  if (language === 'kn') {
    switch (action) {
      case 'depart':
        return hasRoad ? `${road} ಕಡೆಗೆ ನಡೆಯಲು ಪ್ರಾರಂಭಿಸಿ` : 'ಗಮ್ಯಸ್ಥಾನದ ಕಡೆಗೆ ನಡೆಯಲು ಪ್ರಾರಂಭಿಸಿ';
      case 'left':
        return hasRoad ? `ಎಡಕ್ಕೆ ತಿರುಗಿ, ${road} ಮೇಲೆ` : 'ಎಡಕ್ಕೆ ತಿರುಗಿ';
      case 'right':
        return hasRoad ? `ಬಲಕ್ಕೆ ತಿರುಗಿ, ${road} ಮೇಲೆ` : 'ಬಲಕ್ಕೆ ತಿರುಗಿ';
      case 'slight-left':
        return hasRoad ? `ಎಡಕ್ಕೆ ಸ್ವಲ್ಪ ತಿರುಗಿ, ${road} ಮೇಲೆ` : 'ಎಡಕ್ಕೆ ಸ್ವಲ್ಪ ತಿರುಗಿ';
      case 'slight-right':
        return hasRoad ? `ಬಲಕ್ಕೆ ಸ್ವಲ್ಪ ತಿರುಗಿ, ${road} ಮೇಲೆ` : 'ಬಲಕ್ಕೆ ಸ್ವಲ್ಪ ತಿರುಗಿ';
      case 'sharp-left':
        return hasRoad ? `ಎಡಕ್ಕೆ ತೀವ್ರವಾಗಿ ತಿರುಗಿ, ${road} ಮೇಲೆ` : 'ಎಡಕ್ಕೆ ತೀವ್ರವಾಗಿ ತಿರುಗಿ';
      case 'sharp-right':
        return hasRoad ? `ಬಲಕ್ಕೆ ತೀವ್ರವಾಗಿ ತಿರುಗಿ, ${road} ಮೇಲೆ` : 'ಬಲಕ್ಕೆ ತೀವ್ರವಾಗಿ ತಿರುಗಿ';
      case 'uturn':
        return 'ಯು-ಟರ್ನ್ ಮಾಡಿ';
      case 'roundabout':
        if (exit) return `ವೃತ್ತವನ್ನು ಪ್ರವೇಶಿಸಿ ಮತ್ತು ${exit} ನೇ ನಿರ್ಗಮನ ತೆಗೆದುಕೊಳ್ಳಿ`;
        return 'ವೃತ್ತದ ಮೂಲಕ ಸಾಗಿ';
      case 'merge':
        return hasRoad ? `${road} ಗೆ ವಿಲೀನವಾಗಿ` : 'ವಿಲೀನವಾಗಿ';
      case 'ramp':
        return hasRoad ? `ರ್ಯಾಂಪ್ ತೆಗೆದುಕೊಳ್ಳಿ, ${road} ಮೇಲೆ` : 'ರ್ಯಾಂಪ್ ತೆಗೆದುಕೊಳ್ಳಿ';
      case 'arrive':
        return 'ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿ';
      default:
        return hasRoad ? `ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ, ${road} ಮೇಲೆ` : 'ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ';
    }
  }

  switch (action) {
    case 'depart':
      return hasRoad ? `Start walking toward ${road}` : 'Start walking toward your destination';
    case 'left':
      return hasRoad ? `Turn left onto ${road}` : 'Turn left';
    case 'right':
      return hasRoad ? `Turn right onto ${road}` : 'Turn right';
    case 'slight-left':
      return hasRoad ? `Bear left onto ${road}` : 'Bear left';
    case 'slight-right':
      return hasRoad ? `Bear right onto ${road}` : 'Bear right';
    case 'sharp-left':
      return hasRoad ? `Turn sharp left onto ${road}` : 'Turn sharp left';
    case 'sharp-right':
      return hasRoad ? `Turn sharp right onto ${road}` : 'Turn sharp right';
    case 'uturn':
      return 'Make a U-turn';
    case 'roundabout':
      if (exit) return `Take the roundabout and exit at exit ${exit}`;
      return 'Take the roundabout';
    case 'merge':
      return hasRoad ? `Merge onto ${road}` : 'Merge';
    case 'ramp':
      return hasRoad ? `Take the ramp onto ${road}` : 'Take the ramp';
    case 'arrive':
      return 'Arrive at your destination';
    default:
      return hasRoad ? `Continue straight on ${road}` : 'Continue straight';
  }
}

export function getLocalizedStepInstruction(step: WalkingStep, language: VoiceLanguage): string {
  return localizedAction(step, language);
}

export function formatVoiceDistance(meters: number, language: VoiceLanguage): string {
  const rounded = Math.max(5, Math.round(meters / 5) * 5);
  if (rounded >= 1000) {
    const kilometers = (rounded / 1000).toFixed(rounded >= 10_000 ? 0 : 1);
    if (language === 'hi') return `${kilometers} किलोमीटर`;
    if (language === 'kn') return `${kilometers} ಕಿಲೋಮೀಟರ್`;
    return `${kilometers} kilometers`;
  }
  if (language === 'hi') return `${rounded} मीटर`;
  if (language === 'kn') return `${rounded} ಮೀಟರ್`;
  return `${rounded} meters`;
}

function formatSpokenDuration(seconds: number, language: VoiceLanguage): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (language === 'hi') return `${minutes} मिनट`;
  if (language === 'kn') return `${minutes} ನಿಮಿಷ`;
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

function lowerFirst(value: string): string {
  return value.length > 0 ? value[0].toLowerCase() + value.slice(1) : value;
}

export function buildManeuverAnnouncement(
  step: WalkingStep,
  distanceMeters: number,
  language: VoiceLanguage
): string {
  const action = getLocalizedStepInstruction(step, language);
  if (distanceMeters <= 8) {
    if (language === 'hi') return `${action}।`;
    if (language === 'kn') return `${action}.`;
    return `${action}.`;
  }
  const distance = formatVoiceDistance(distanceMeters, language);
  if (language === 'hi') return `${distance} में ${action}।`;
  if (language === 'kn') return `${distance} ನಂತರ ${action}.`;
  return `In ${distance}, ${lowerFirst(action)}.`;
}

export interface SpokenDestination {
  id?: string;
  name: string;
}

// Common campus destinations with established Hindi and Kannada names, keyed by location id.
// Names not listed here are announced with the localized generic word for "your destination"
// so English names are not read out needlessly in Hindi or Kannada speech.
const SPOKEN_DESTINATION_NAMES: Record<string, { hi: string; kn: string }> = {
  'main-gate': { hi: 'मुख्य द्वार', kn: 'ಮುಖ್ಯ ದ್ವಾರ' },
  library: { hi: 'पुस्तकालय', kn: 'ಗ್ರಂಥಾಲಯ' },
  canteen: { hi: 'कैंटीन', kn: 'ಕ್ಯಾಂಟೀನ್' },
  gymnasium: { hi: 'जिम', kn: 'ಜಿಮ್' },
  washroom: { hi: 'शौचालय', kn: 'ಶೌಚಾಲಯ' },
  'parking-area': { hi: 'पार्किंग क्षेत्र', kn: 'ಪಾರ್ಕಿಂಗ್ ಪ್ರದೇಶ' },
  'basketball-court': { hi: 'बास्केटबॉल कोर्ट', kn: 'ಬಾಸ್ಕೆಟ್‌ಬಾಲ್ ಅಂಕಣ' },
  'shiva-temple': { hi: 'शिव मंदिर', kn: 'ಶಿವ ದೇವಾಲಯ' },
  'canara-bank': { hi: 'केनरा बैंक', kn: 'ಕೆನರಾ ಬ್ಯಾಂಕ್' },
  'mba-block': { hi: 'एमबीए ब्लॉक', kn: 'ಎಂಬಿಎ ಬ್ಲಾಕ್' },
  'it-block-mca': { hi: 'आईटी ब्लॉक', kn: 'ಐಟಿ ಬ್ಲಾಕ್' },
  'mechanical-block': { hi: 'मैकेनिकल ब्लॉक', kn: 'ಯಾಂತ್ರಿಕ ಬ್ಲಾಕ್' },
  'administrative-block': { hi: 'प्रशासनिक ब्लॉक', kn: 'ಆಡಳಿತ ಬ್ಲಾಕ್' },
  'seminar-hall': { hi: 'सेमिनार हॉल', kn: 'ಸೆಮಿನಾರ್ ಹಾಲ್' },
  'mini-auditorium': { hi: 'मिनी ऑडिटोरियम', kn: 'ಮಿನಿ ಆಡಿಟೋರಿಯಮ್' },
  'boys-hostel': { hi: 'बॉयज़ हॉस्टल', kn: 'ಬಾಲಕರ ಹಾಸ್ಟೆಲ್' },
  'girls-hostel': { hi: 'गर्ल्स हॉस्टल', kn: 'ಬಾಲಕಿಯರ ಹಾಸ್ಟೆಲ್' },
  'academic-block-1': { hi: 'शैक्षणिक ब्लॉक 1', kn: 'ಶೈಕ್ಷಣಿಕ ಬ್ಲಾಕ್ 1' },
  'academic-block-2': { hi: 'शैक्षणिक ब्लॉक 2', kn: 'ಶೈಕ್ಷಣಿಕ ಬ್ಲಾಕ್ 2' },
  'academic-block-3': { hi: 'शैक्षणिक ब्लॉक 3', kn: 'ಶೈಕ್ಷಣಿಕ ಬ್ಲಾಕ್ 3' },
  'academic-block-4': { hi: 'शैक्षणिक ब्लॉक 4', kn: 'ಶೈಕ್ಷಣಿಕ ಬ್ಲಾಕ್ 4' },
  'academic-block-5': { hi: 'शैक्षणिक ब्लॉक 5', kn: 'ಶೈಕ್ಷಣಿಕ ಬ್ಲಾಕ್ 5' },
  'first-grade-college': { hi: 'प्रथम श्रेणी कॉलेज', kn: 'ಪ್ರಥಮ ದರ್ಜೆ ಕಾಲೇಜು' },
  'pu-college': { hi: 'पीयू कॉलेज', kn: 'ಪಿಯು ಕಾಲೇಜು' },
  'student-activity-centre': { hi: 'छात्र गतिविधि केंद्र', kn: 'ವಿದ್ಯಾರ್ಥಿ ಚಟುವಟಿಕೆ ಕೇಂದ್ರ' },
  'gallery-area': { hi: 'गैलरी क्षेत्र', kn: 'ಗ್ಯಾಲರಿ ಪ್ರದೇಶ' },
  'centre-of-excellence': { hi: 'सेंटर ऑफ एक्सीलेंस', kn: 'ಸೆಂಟರ್ ಆಫ್ ಎಕ್ಸಲೆನ್ಸ್' },
};

export function getSpokenDestinationName(
  destination: SpokenDestination,
  language: VoiceLanguage
): string | null {
  if (language === 'en') return destination.name;
  if (!destination.id) return null;
  return SPOKEN_DESTINATION_NAMES[destination.id]?.[language] ?? null;
}

export function buildNavigationStartAnnouncement(
  route: WalkingRoute,
  destination: SpokenDestination,
  language: VoiceLanguage
): string {
  const firstStep = route.steps[0];
  const firstInstruction = firstStep ? getLocalizedStepInstruction(firstStep, language) : '';
  const distance = formatVoiceDistance(route.distanceMeters, language);
  const duration = formatSpokenDuration(route.durationSeconds, language);
  const spokenName = getSpokenDestinationName(destination, language);

  if (language === 'hi') {
    const lead = spokenName
      ? `${spokenName} तक पैदल नेविगेशन शुरू हो रहा है।`
      : 'आपके गंतव्य तक पैदल नेविगेशन शुरू हो रहा है।';
    return `${lead} ${distance} चलना है, लगभग ${duration}। ${firstInstruction}।`;
  }
  if (language === 'kn') {
    const lead = spokenName
      ? `${spokenName} ಗೆ ನಡಿಗೆ ಮಾರ್ಗದರ್ಶನ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ.`
      : 'ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನಕ್ಕೆ ನಡಿಗೆ ಮಾರ್ಗದರ್ಶನ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ.';
    return `${lead} ${distance} ನಡೆಯಬೇಕು, ಸುಮಾರು ${duration}. ${firstInstruction}.`;
  }
  return `Starting walking navigation to ${destination.name}. ${distance} walk, about ${duration}. ${firstInstruction}.`;
}

export function buildArrivalAnnouncement(
  destination: SpokenDestination,
  language: VoiceLanguage
): string {
  const spokenName = getSpokenDestinationName(destination, language);
  if (language === 'hi') {
    return spokenName
      ? `आप ${spokenName} पहुंच गए हैं।`
      : 'आप अपने गंतव्य पर पहुंच गए हैं।';
  }
  if (language === 'kn') {
    return spokenName
      ? `ನೀವು ${spokenName} ತಲುಪಿದ್ದೀರಿ.`
      : 'ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನ ತಲುಪಿದ್ದೀರಿ.';
  }
  return `You have arrived at ${destination.name}.`;
}

export function buildRerouteAnnouncement(language: VoiceLanguage): string {
  if (language === 'hi') {
    return 'आप मार्ग से भटक गए हैं। आपकी वर्तमान स्थिति से मार्ग अपडेट किया गया है।';
  }
  if (language === 'kn') {
    return 'ನೀವು ಮಾರ್ಗದಿಂದ ದೂರ ಹೋಗಿದ್ದೀರಿ. ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳದಿಂದ ಮಾರ್ಗವನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ.';
  }
  return 'You are off route. Route updated from your current location.';
}
