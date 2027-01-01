import type { MessageDescriptor, MessageParams } from './message';

export type Language = 'en' | 'kn' | 'hi';

export const LANGUAGES: { code: Language; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

export const RNSIT = {
  fullName: 'R N S Institute of Technology',
  shortName: 'RNSIT',
  tagline: {
    en: 'Smart Campus Navigation for RNSIT',
    kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಗಾಗಿ ಸ್ಮಾರ್ಟ್ ಕ್ಯಾಂಪಸ್ ನ್ಯಾವಿಗೇಶನ್',
    hi: 'आरएनएसआईटी के लिए स्मार्ट कैंपस नेविगेशन',
  },
  established: 2001,
};

type Dict = Record<string, Record<Language, string>>;

const T: Dict = {
  // Navbar
  'nav.home': { en: 'Home', kn: 'ಮುಖಪುಟ', hi: 'होम' },
  'nav.explore': { en: 'Explore', kn: 'ಅನ್ವೇಷಿಸಿ', hi: 'एक्सप्लोर' },
  'nav.directory': { en: 'Directory', kn: 'ಡೈರೆಕ್ಟರಿ', hi: 'डायरेक्टरी' },
  'nav.about': { en: 'About', kn: 'ನಮ್ಮ ಬಗ್ಗೆ', hi: 'हमारे बारे में' },
  'nav.academicHub': { en: 'Academic Hub', kn: 'ಶೈಕ್ಷಣಿಕ ಕೇಂದ್ರ', hi: 'शैक्षणिक केंद्र' },
  'nav.find': { en: 'Find a Location', kn: 'ಸ್ಥಳ ಹುಡುಕಿ', hi: 'स्थान खोजें' },

  // Hero
  'hero.badge': { en: 'Smart Campus Navigation', kn: 'ಸ್ಮಾರ್ಟ್ ಕ್ಯಾಂಪಸ್ ನ್ಯಾವಿಗೇಶನ್', hi: 'स्मार्ट कैंपस नेविगेशन' },
  'hero.title1': { en: 'Find Your Way Around', kn: 'ಕ್ಯಾಂಪಸ್‌ನಲ್ಲಿ ನಿಮ್ಮ ದಾರಿ', hi: 'कैंपस में अपना रास्ता' },
  'hero.title2': { en: 'RNSIT Campus', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಕ್ಯಾಂಪಸ್', hi: 'आरएनएसआईटी कैंपस' },
  'hero.subtitle': {
    en: 'CampusWay helps students, faculty and visitors find RNSIT locations that have been checked against their published sources, with a live map and searchable directory.',
    kn: 'ಪ್ರಕಟಿತ ಮೂಲಗಳೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿದ ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಸ್ಥಳಗಳನ್ನು ಲೈವ್ ನಕ್ಷೆ ಮತ್ತು ಹುಡುಕಬಹುದಾದ ಡೈರೆಕ್ಟರಿಯ ಮೂಲಕ ಹುಡುಕಲು ಕ್ಯಾಂಪಸ್‌ವೇ ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
    hi: 'कैंपसवे लाइव मानचित्र और खोज योग्य डायरेक्टरी के माध्यम से प्रकाशित स्रोतों से सत्यापित आरएनएसआईटी स्थान खोजने में मदद करता है।',
  },
  'hero.searchPlaceholder': { en: 'Search a location — e.g. library, canteen, ECE dept…', kn: 'ಸ್ಥಳ ಹುಡುಕಿ — ಉದಾ. ಗ್ರಂಥಾಲಯ, ಅಪ್ಪಣೆ…', hi: 'स्थान खोजें — जैसे पुस्तकालय, कैंटीन…' },
  'hero.search': { en: 'Search', kn: 'ಹುಡುಕಿ', hi: 'खोजें' },
  'hero.explore': { en: 'Explore Campus', kn: 'ಕ್ಯಾಂಪಸ್ ಅನ್ವೇಷಿಸಿ', hi: 'कैंपस एक्सप्लोर करें' },
  'hero.browse': { en: 'Browse Directory', kn: 'ಡೈರೆಕ್ಟರಿ ನೋಡಿ', hi: 'डायरेक्टरी देखें' },
  'hero.nearest': { en: 'Nearest open now', kn: 'ಹತ್ತಿರದ ತೆರೆದಿರುವಿಕೆ', hi: 'निकटतम खुला' },

  // Quick links
  'quick.library': { en: 'Library', kn: 'ಗ್ರಂಥಾಲಯ', hi: 'पुस्तकालय' },
  'quick.canteen': { en: 'Canteen', kn: 'ಅಪ್ಪಣೆ', hi: 'कैंटीन' },
  'quick.labs': { en: 'Labs', kn: 'ಪ್ರಯೋಗಾಲಯಗಳು', hi: 'लैब' },
  'quick.departments': { en: 'Departments', kn: 'ಇಲಾಖೆಗಳು', hi: 'विभाग' },

  // Stats
  'stats.listings': { en: 'Campus Listings', kn: 'ಕ್ಯಾಂಪಸ್ ಪಟ್ಟಿಗಳು', hi: 'कैंपस सूची' },
  'stats.categories': { en: 'Active Categories', kn: 'ಸಕ್ರಿಯ ವರ್ಗಗಳು', hi: 'सक्रिय श्रेणियां' },
  'stats.walkable': { en: 'Route-ready locations', kn: 'ದಾರಿಗೆ ಸಿದ್ಧ ಸ್ಥಳಗಳು', hi: 'मार्ग-तैयार स्थान' },

  // Sections
  'section.everything.title': { en: 'Everything at RNSIT, One Search Away', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ‌ನ ಎಲ್ಲವೂ, ಒಂದೇ ಹುಡುಕಾಟದಲ್ಲಿ', hi: 'आरएनएसआईटी का सब कुछ, एक खोज में' },
  'section.everything.sub': { en: 'Browse canonical campus destinations by category. Survey points are labeled clearly; unverified paths are not used for directions.', kn: 'ಕ್ಯಾಂಪಸ್ ಸ್ಥಳಗಳನ್ನು ವರ್ಗದ ಮೂಲಕ ನೋಡಿ. ಸಮೀಕ್ಷಿತ ಸ್ಥಳಗಳನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ; ಪರಿಶೀಲಿಸದ ಮಾರ್ಗಗಳನ್ನು ದಿಕ್ಕುಗಳಿಗಾಗಿ ಬಳಸುವುದಿಲ್ಲ.', hi: 'कैंपस स्थानों को श्रेणी के अनुसार देखें। सर्वे स्थान स्पष्ट रूप से चिह्नित हैं; अपुष्ट रास्तों से दिशा-निर्देश नहीं दिए जाते।' },
  'section.how.title': { en: 'How CampusWay Works', kn: 'ಕ್ಯಾಂಪಸ್‌ವೇ ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ', hi: 'कैंपसवे कैसे काम करता है' },
  'section.how.sub': { en: 'Three simple steps from "Where is it?" to "I\'m here."', kn: '"ಎಲ್ಲಿದೆ?" ದಿಂದ "ನಾನು ಬಂದಿದ್ದೇನೆ" ವರೆಗೆ ಮೂರು ಸರಳ ಹಂತಗಳು.', hi: '"यह कहां है?" से "मैं आ गया" तक तीन आसान कदम।' },
  'section.testimonial': {
    en: 'Survey points are marked clearly; walking routes appear only after pedestrian paths are field-verified.',
    kn: 'ಸಮೀಕ್ಷಿತ ಸ್ಥಳಗಳನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ; ಪಾದಚಾರಿ ಮಾರ್ಗಗಳನ್ನು ಸ್ಥಳದಲ್ಲೇ ಪರಿಶೀಲಿಸಿದ ನಂತರವೇ ನಡೆದು ಹೋಗುವ ದಾರಿಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತದೆ.',
    hi: 'सर्वे स्थान स्पष्ट रूप से चिह्नित हैं; पैदल मार्गों के मैदानी सत्यापन के बाद ही दिशा-निर्देश दिखाए जाते हैं.',
  },
  'section.testimonial.author': { en: 'CampusWay data standard', kn: 'ಕ್ಯಾಂಪಸ್‌ವೇ ಡೇಟಾ ಮಾನದಂಡ', hi: 'कैंपसवे डेटा मानक' },
  'section.cta': { en: 'Start Exploring', kn: 'ಅನ್ವೇಷಿಸಲು ಪ್ರಾರಂಭಿಸಿ', hi: 'एक्सप्लोर करना शुरू करें' },
  'section.record': { en: 'record', kn: 'ದಾಖಲೆ', hi: 'रिकॉर्ड' },
  'section.records': { en: 'records', kn: 'ದಾಖಲೆಗಳು', hi: 'रिकॉर्ड' },

  // Steps
  'step1.title': { en: 'Search or Browse', kn: 'ಹುಡುಕಿ ಅಥವಾ ನೋಡಿ', hi: 'खोजें या ब्राउज़ करें' },
  'step1.text': { en: 'Type a building name, a department, or pick a category from the campus directory.', kn: 'ಕಟ್ಟಡದ ಹೆಸರು ಅಥವಾ ಇಲಾಖೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ ವರ್ಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.', hi: 'भवन का नाम या विभाग टाइप करें, या श्रेणी चुनें।' },
  'step2.title': { en: 'See It on the Map', kn: 'ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ', hi: 'मैप पर देखें' },
  'step2.text': { en: 'See surveyed destination points on the campus map; their entrance positions still need field review.', kn: 'ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆಯಲ್ಲಿ ಸಮೀಕ್ಷಿತ ಸ್ಥಳಗಳನ್ನು ನೋಡಿ; ಅವುಗಳ ಪ್ರವೇಶ ಬಿಂದುಗಳನ್ನು ಇನ್ನೂ ಸ್ಥಳದಲ್ಲೇ ಪರಿಶೀಲಿಸಬೇಕಿದೆ.', hi: 'कैंपस मानचित्र पर सर्वे किए गए स्थान देखें; उनके प्रवेश बिंदुओं का अभी मैदानी सत्यापन बाकी है।' },
  'step3.title': { en: 'Get Walking Directions', kn: 'ನಡೆದು ಹೋಗುವ ದಿಕ್ಕುಗಳನ್ನು ಪಡೆಯಿರಿ', hi: 'पैदल दिशा-निर्देश पाएं' },
  'step3.text': { en: 'The recorded walk is retained as a provisional path network. Each connection needs geometry and on-site walkability validation before directions use it.', kn: 'ದಾಖಲಿಸಿದ ನಡಿಗೆಯನ್ನು ತಾತ್ಕಾಲಿಕ ಮಾರ್ಗ ಜಾಲವಾಗಿ ಉಳಿಸಲಾಗಿದೆ. ದಿಕ್ಕುಗಳಲ್ಲಿ ಬಳಸುವ ಮೊದಲು ಪ್ರತಿಯೊಂದು ಸಂಪರ್ಕದ ಜ್ಯಾಮಿತಿ ಮತ್ತು ಸ್ಥಳದಲ್ಲಿನ ನಡೆದುಹೋಗುವ ಸಾಧ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಬೇಕು.', hi: 'रिकॉर्ड की गई पैदल यात्रा को अस्थायी पथ नेटवर्क के रूप में रखा गया है। दिशा-निर्देशों में उपयोग से पहले हर कनेक्शन की ज्यामिति और मौके पर पैदल चलने की संभावना जाँची जानी चाहिए।' },

  // Explore
  'explore.title': { en: 'Explore RNSIT Campus', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಕ್ಯಾಂಪಸ್ ಅನ್ವೇಷಿಸಿ', hi: 'आरएनएसआईटी कैंपस एक्सप्लोर करें' },
  'explore.subtitle': { en: 'Browse surveyed campus points and check whether a field-verified walking route connects them.', kn: 'ಸಮೀಕ್ಷೆ ಮಾಡಿದ ಕ್ಯಾಂಪಸ್ ಸ್ಥಳಗಳನ್ನು ನೋಡಿ; ಸ್ಥಳದಲ್ಲೇ ದೃಢಪಡಿಸಿದ ನಡೆದುಹೋಗುವ ಮಾರ್ಗ ಲಭ್ಯವಿದೆಯೇ ಪರಿಶೀಲಿಸಿ.', hi: 'सर्वे किए गए कैंपस स्थान देखें और जाँचें कि उन्हें जोड़ने वाला पैदल मार्ग सत्यापित है या नहीं।' },
  'explore.search': { en: 'Search Location', kn: 'ಸ್ಥಳ ಹುಡುಕಿ', hi: 'स्थान खोजें' },
  'explore.searchPlaceholder': { en: 'Building, department, facility…', kn: 'ಕಟ್ಟಡ, ಇಲಾಖೆ, ಸೌಲಭ್ಯ…', hi: 'भवन, विभाग, सुविधा…' },
  'explore.categories': { en: 'Categories', kn: 'ವರ್ಗಗಳು', hi: 'श्रेणियां' },
  'explore.all': { en: 'All', kn: 'ಎಲ್ಲಾ', hi: 'सभी' },
  'explore.plan': { en: 'Plan a Route', kn: 'ದಾರಿ ಯೋಜಿಸಿ', hi: 'रास्ता योजना' },
  'explore.start': { en: 'Main Gate (Default)', kn: 'ಮುಖ್ಯ ದ್ವಾರ (ಪೂರ್ವನಿಯೋಜಿತ)', hi: 'मुख्य गेट (डिफ़ॉल्ट)' },
  'explore.destination': { en: 'Choose destination…', kn: 'ಗಮ್ಯಸ್ಥಾನ ಆಯ್ಕೆ ಮಾಡಿ…', hi: 'गंतव्य चुनें…' },
  'explore.navigate': { en: 'Navigate Here', kn: 'ಇಲ್ಲಿಗೆ ನ್ಯಾವಿಗೇಟ್', hi: 'यहां नेविगेट करें' },
  'explore.results': { en: 'locations', kn: 'ಸ್ಥಳಗಳು', hi: 'स्थान' },
  'explore.noResults': { en: 'No locations match your search.', kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಸ್ಥಳಗಳು ಸಿಗಲಿಲ್ಲ.', hi: 'आपकी खोज से मेल खाता कोई स्थान नहीं।' },
  'explore.routeHint': { en: 'Tap any pin on the map, or choose a destination from the list, to highlight a route.', kn: 'ದಾರಿ ಗುರುತಿಸಲು ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಒತ್ತಿ ಅಥವಾ ಗಮ್ಯಸ್ಥಾನ ಆಯ್ಕೆ ಮಾಡಿ.', hi: 'रास्ता दिखाने के लिए मैप पर कोई पिन टैप करें या सूची से गंतव्य चुनें।' },
  'explore.route': { en: 'Route', kn: 'ದಾರಿ', hi: 'रास्ता' },
  'explore.walk': { en: 'min walk from Main Gate', kn: 'ನಿಮಿಷ ಮುಖ್ಯ ದ್ವಾರದಿಂದ', hi: 'मिनट पैदल मुख्य गेट से' },
  'explore.tapWalkPrefix': { en: 'Approx.', kn: 'ಸುಮಾರು', hi: 'लगभग' },
  'explore.follow': { en: 'Follow the teal path on the map.', kn: 'ನಕ್ಷೆಯಲ್ಲಿ ಹಸಿರು ದಾರಿಯನ್ನು ಅನುಸರಿಸಿ.', hi: 'मैप पर हरे रास्ते का पालन करें।' },
  'explore.tapPin': { en: 'Interactive preview · tap a pin', kn: 'ಸಂವಾದಾತ್ಮಕ ನೋಟ · ಪಿನ್ ಒತ್ತಿ', hi: 'इंटरैक्टिव प्रीव्यू · पिन टैप करें' },

  // Directory
  'dir.title': { en: 'RNSIT Campus Directory', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಕ್ಯಾಂಪಸ್ ಡೈರೆಕ್ಟರಿ', hi: 'आरएनएसआईटी कैंपस डायरेक्टरी' },
  'dir.subtitle': { en: 'Search locations reviewed against their linked sources, or filter the verified campus directory by category.', kn: 'ಮೂಲಗಳೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಪರಿಶೀಲಿಸಿದ ಕ್ಯಾಂಪಸ್ ಡೈರೆಕ್ಟರಿಯನ್ನು ವರ್ಗದ ಮೂಲಕ ವಿಂಗಡಿಸಿ.', hi: 'स्रोतों से सत्यापित स्थान खोजें या सत्यापित कैंपस डायरेक्टरी को श्रेणी के अनुसार फ़िल्टर करें।' },
  'dir.searchPlaceholder': { en: 'Search buildings, labs, departments…', kn: 'ಕಟ್ಟಡಗಳು, ಪ್ರಯೋಗಾಲಯಗಳು, ಇಲಾಖೆಗಳು…', hi: 'भवन, लैब, विभाग खोजें…' },
  'dir.allLocations': { en: 'All Locations', kn: 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು', hi: 'सभी स्थान' },
  'dir.showing': { en: 'Showing', kn: 'ತೋರಿಸಲಾಗಿದೆ', hi: 'दिखा रहे हैं' },
  'dir.of': { en: 'of', kn: 'ರಲ್ಲಿ', hi: 'में से' },
  'dir.viewDetails': { en: 'View details', kn: 'ವಿವರ ನೋಡಿ', hi: 'विवरण देखें' },
  'dir.notFound.title': { en: 'No locations found', kn: 'ಸ್ಥಳಗಳು ಸಿಗಲಿಲ್ಲ', hi: 'कोई स्थान नहीं मिला' },
  'dir.notFound.text': { en: "Try a different name or clear the category filter to see everything on campus.", kn: 'ಬೇರೆ ಹೆಸರನ್ನು ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ವರ್ಗ ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ.', hi: 'दूसरा नाम आज़माएं या श्रेणी फ़िल्टर हटाएं।' },
  'dir.cantFind': { en: "Can't find what you're looking for?", kn: 'ನೀವು ಹುಡುಕುತ್ತಿರುವುದು ಸಿಗಲಿಲ್ಲವೇ?', hi: 'जो आप खोज रहे हैं वह नहीं मिल रहा?' },
  'dir.cantFind.text': { en: 'Open the interactive map to explore the verified locations currently available.', kn: 'ಪ್ರಸ್ತುತ ಲಭ್ಯವಿರುವ ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳಗಳನ್ನು ಅನ್ವೇಷಿಸಲು ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆಯನ್ನು ತೆರೆಯಿರಿ.', hi: 'वर्तमान में उपलब्ध सत्यापित स्थानों को देखने के लिए इंटरैक्टिव मानचित्र खोलें।' },
  'dir.openMap': { en: 'Open Campus Map', kn: 'ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆ ತೆರೆಯಿರಿ', hi: 'कैंपस मैप खोलें' },

  // Details
  'det.notFound': { en: 'Location not found', kn: 'ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ', hi: 'स्थान नहीं मिला' },
  'det.notFound.text': { en: "The location you're looking for isn't in the RNSIT campus directory.", kn: 'ನೀವು ಹುಡುಕುತ್ತಿರುವ ಸ್ಥಳವು ಡೈರೆಕ್ಟರಿಯಲ್ಲಿ ಇಲ್ಲ.', hi: 'आप जो खोज रहे हैं वह डायरेक्टरी में नहीं है।' },
  'det.backToDirectory': { en: 'Back to Directory', kn: 'ಡೈರೆಕ್ಟರಿಗೆ ಹಿಂದಿರುಗಿ', hi: 'डायरेक्टरी पर वापस' },
  'det.back': { en: 'Back to directory', kn: 'ಡೈರೆಕ್ಟರಿಗೆ ಹಿಂದಿರುಗಿ', hi: 'डायरेक्टरी पर वापस' },
  'det.depts': { en: 'Departments & Offices', kn: 'ಇಲಾಖೆಗಳು ಮತ್ತು ಕಚೇರಿಗಳು', hi: 'विभाग और कार्यालय' },
  'det.facilities': { en: 'Facilities Available', kn: 'ಲಭ್ಯವಿರುವ ಸೌಲಭ್ಯಗಳು', hi: 'उपलब्ध सुविधाएं' },
  'det.map': { en: 'Location on Campus Map', kn: 'ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳ', hi: 'कैंपस मैप पर स्थान' },
  'det.floors': { en: 'Floors & Rooms', kn: 'ಮಹಡಿಗಳು ಮತ್ತು ಕೋಣೆಗಳು', hi: 'फ्लोर और कमरे' },
  'det.floor': { en: 'floor', kn: 'ಮಹಡಿ', hi: 'फ्लोर' },
  'det.floorsPlural': { en: 'floors', kn: 'ಮಹಡಿಗಳು', hi: 'फ्लोर' },
  'det.singleFloor': { en: 'Single Floor', kn: 'ಒಂದು ಮಹಡಿ', hi: 'एक फ्लोर' },
  'det.more': { en: 'More in', kn: 'ಇನ್ನಷ್ಟು', hi: 'इसमें और भी' },
  'det.allLocations': { en: 'All Locations', kn: 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು', hi: 'सभी स्थान' },

  // About
  'about.badge': { en: 'About the Project', kn: 'ಯೋಜನೆಯ ಬಗ್ಗೆ', hi: 'परियोजना के बारे में' },
  'about.title': { en: 'Making Every Corner of RNSIT Easy to Find', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ‌ನ ಎಲ್ಲಾ ಮೂಲೆಗಳನ್ನು ಸುಲಭವಾಗಿ ಹುಡುಕಿ', hi: 'आरएनएसआईटी का हर कोना खोजना आसान' },
  'about.purpose': { en: 'Our Purpose', kn: 'ನಮ್ಮ ಉದ್ದೇಶ', hi: 'हमारा उद्देश्य' },
  'about.purposeText': {
    en: 'Large campuses like RNSIT can be confusing — especially during admissions, orientation week and examination days. CampusWay was created to remove that confusion with a single, easy-to-use map and directory that works on any device.',
    kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ‌ನಂತಹ ದೊಡ್ಡ ಕ್ಯಾಂಪಸ್‌ಗಳು ಗೊಂದಲ ಉಂಟುಮಾಡಬಹುದು — ವಿಶೇಷವಾಗಿ ಪ್ರವೇಶ ಮತ್ತು ಪರೀಕ್ಷೆಯ ದಿನಗಳಲ್ಲಿ. ಕ್ಯಾಂಪಸ್‌ವೇ ಆ ಗೊಂದಲವನ್ನು ನಿವಾರಿಸಲು ರಚಿಸಲಾಗಿದೆ.',
    hi: 'आरएनएसआईटी जैसे बड़े कैंपस में भ्रम हो सकता है — विशेषकर प्रवेश और परीक्षा के दिनों में। कैंपसवे उस भ्रम को दूर करने के लिए बनाया गया है।',
  },
  'about.purposeText2': {
    en: 'CampusWay uses canonical campus names alongside the supplied GPS survey. The user-confirmed walking trace forms a provisional path network; each connection needs geometry and on-site walkability validation before directions can use it.',
    kn: 'ಕ್ಯಾಂಪಸ್‌ವೇ ಒದಗಿಸಿದ GPS ಸಮೀಕ್ಷೆಯೊಂದಿಗೆ ಪ್ರಮಾಣಿತ ಕ್ಯಾಂಪಸ್ ಹೆಸರುಗಳನ್ನು ಬಳಸುತ್ತದೆ. ಬಳಕೆದಾರರು ದೃಢಪಡಿಸಿದ ನಡಿಗೆಯ ಟ್ರ್ಯಾಕ್ ತಾತ್ಕಾಲಿಕ ಮಾರ್ಗ ಜಾಲವಾಗಿದೆ; ದಿಕ್ಕುಗಳಲ್ಲಿ ಬಳಸುವ ಮೊದಲು ಪ್ರತಿಯೊಂದು ಸಂಪರ್ಕದ ಜ್ಯಾಮಿತಿ ಮತ್ತು ಸ್ಥಳದಲ್ಲಿನ ನಡೆದುಹೋಗುವ ಸಾಧ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಬೇಕು.',
    hi: 'कैंपसवे दिए गए GPS सर्वे के साथ मानक कैंपस नामों का उपयोग करता है। उपयोगकर्ता द्वारा पुष्टि की गई पैदल यात्रा अस्थायी पथ नेटवर्क है; दिशा-निर्देशों में उपयोग से पहले हर कनेक्शन की ज्यामिति और मौके पर पैदल चलने की संभावना जाँची जानी चाहिए।',
  },
  'about.includes': { en: 'What CampusWay Includes', kn: 'ಕ್ಯಾಂಪಸ್‌ವೇ‌ನಲ್ಲಿ ಏನಿದೆ', hi: 'कैंपसवे में क्या शामिल है' },
  'about.includesSub': { en: 'Everything works together as one complete navigation experience.', kn: 'ಎಲ್ಲವೂ ಒಟ್ಟಿಗೆ ಸಂಪೂರ್ಣ ನ್ಯಾವಿಗೇಶನ್ ಅನುಭವವನ್ನು ನೀಡುತ್ತದೆ.', hi: 'सब कुछ मिलकर एक संपूर्ण नेविगेशन अनुभव बनाता है।' },


  // Benefits
  'benefit1.title': { en: 'Save Time Every Day', kn: 'ಪ್ರತಿದಿನ ಸಮಯ ಉಳಿಸಿ', hi: 'हर दिन समय बचाएं' },
  'benefit1.text': { en: 'Stop asking for directions — reach any classroom, lab or office in minutes, even on your first visit.', kn: 'ದಾರಿ ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ — ಮೊದಲ ಭೇಟಿಯಲ್ಲೇ ನಿಮಿಷಗಳಲ್ಲಿ ತಲುಪಿ.', hi: 'रास्ता पूछना बंद करें — पहली बार में ही मिनटों में पहुंचें।' },
  'benefit2.title': { en: 'Welcome for Visitors', kn: 'ಸಂದರ್ಶಕರಿಗೆ ಸ್ವಾಗತ', hi: 'आगंतुकों के लिए स्वागत' },
  'benefit2.text': { en: 'Guests, parents and new joiners can navigate the RNSIT campus confidently without a personal guide.', kn: 'ಅತಿಥಿಗಳು, ಪೋಷಕರು ಮತ್ತು ಹೊಸಬರು ಮಾರ್ಗದರ್ಶಕರಿಲ್ಲದೆ ಕ್ಯಾಂಪಸ್ ಅನ್ನು ವಿಶ್ವಾಸದಿಂದ ನೋಡಬಹುದು.', hi: 'मेहमान, अभिभावक और नए लोग बिना गाइड के आत्मविश्वास से कैंपस देख सकते हैं।' },
  'benefit3.title': { en: 'Accessible for Everyone', kn: 'ಎಲ್ಲರಿಗೂ ಸುಲಭ', hi: 'सबके लिए सुलभ' },
  'benefit3.text': { en: 'Three languages — Kannada, English and Hindi — plus clear categories make it easy for everyone to get around.', kn: 'ಮೂರು ಭಾಷೆಗಳು — ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಹಿಂದಿ — ಎಲ್ಲರಿಗೂ ಸುಲಭವಾಗಿ ಬಳಸಬಹುದು.', hi: 'तीन भाषाएं — कन्नड़, अंग्रेज़ी और हिंदी — सबके लिए आसान।' },
  'benefit4.title': { en: 'One Source of Truth', kn: 'ಒಂದೇ ವಿಶ್ವಾಸಾರ್ಹ ಮೂಲ', hi: 'एक विश्वसनीय स्रोत' },
  'benefit4.text': { en: 'Room lists, departments and facility details stay consistent for the whole campus in one place.', kn: 'ಕೋಣೆ ಪಟ್ಟಿಗಳು, ಇಲಾಖೆಗಳು ಮತ್ತು ಸೌಲಭ್ಯಗಳ ವಿವರಗಳು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ಸ್ಥಿರವಾಗಿರುತ್ತವೆ.', hi: 'कमरा सूची, विभाग और सुविधा विवरण एक जगह स्थिर रहते हैं।' },

  // Feature cards
  'feature1.title': { en: 'Interactive Campus Map', kn: 'ಸಂವಾದಾತ್ಮಕ ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆ', hi: 'इंटरैक्टिव कैंपस मैप' },
  'feature1.text': { en: 'Verified campus coordinates appear as interactive pins; select one to see its source and location details.', kn: 'ಪರಿಶೀಲಿಸಿದ ಕ್ಯಾಂಪಸ್ ನಿರ್ದೇಶಾಂಕಗಳು ಸಂವಾದಾತ್ಮಕ ಪಿನ್‌ಗಳಾಗಿ ಕಾಣಿಸುತ್ತವೆ; ಮೂಲ ಮತ್ತು ವಿವರಗಳನ್ನು ನೋಡಲು ಆಯ್ಕೆಮಾಡಿ.', hi: 'सत्यापित कैंपस निर्देशांक इंटरैक्टिव पिन के रूप में दिखते हैं; स्रोत और विवरण देखने के लिए चुनें।' },
  'feature2.title': { en: 'Searchable Directory', kn: 'ಹುಡುಕಬಹುದಾದ ಡೈರೆಕ್ಟರಿ', hi: 'खोज योग्य डायरेक्टरी' },
  'feature2.text': { en: 'Search verified locations, review their descriptions and sources, then highlight a result on the map.', kn: 'ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ, ವಿವರಣೆ ಮತ್ತು ಮೂಲಗಳನ್ನು ನೋಡಿ, ನಂತರ ಫಲಿತಾಂಶವನ್ನು ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ.', hi: 'सत्यापित स्थान खोजें, विवरण और स्रोत देखें, फिर परिणाम को मानचित्र पर हाइलाइट करें।' },
  'feature3.title': { en: 'Walking Directions', kn: 'ನಡೆಯುವ ದಿಕ್ಕುಗಳು', hi: 'पैदल दिशा-निर्देश' },
  'feature3.text': { en: 'Request a walking route from your current location when a precise, verified destination is supported.', kn: 'ನಿಖರವಾದ, ಪರಿಶೀಲಿಸಿದ ಗಮ್ಯಸ್ಥಾನ ಬೆಂಬಲಿತವಾಗಿದ್ದಾಗ ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳದಿಂದ ನಡೆದು ಹೋಗುವ ದಾರಿಯನ್ನು ಕೇಳಿ.', hi: 'सटीक, सत्यापित गंतव्य समर्थित होने पर अपने वर्तमान स्थान से पैदल मार्ग मांगें।' },

  // AI assistant
  'ai.title': { en: 'CampusWay Assistant', kn: 'ಕ್ಯಾಂಪಸ್‌ವೇ ಸಹಾಯಕ', hi: 'कैंपसवे सहायक' },
  'ai.subtitle': { en: 'Ask me anything about RNSIT', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಬಗ್ಗೆ ಏನನ್ನಾದರೂ ಕೇಳಿ', hi: 'आरएनएसआईटी के बारे में कुछ भी पूछें' },
  'ai.placeholder': { en: 'Ask about a building, dept, facility…', kn: 'ಕಟ್ಟಡ, ಇಲಾಖೆ ಬಗ್ಗೆ ಕೇಳಿ…', hi: 'भवन, विभाग के बारे में पूछें…' },
  'ai.greeting': { en: "Hi! I'm the CampusWay assistant for RNSIT. Ask me things like \"Where is the library?\" or \"Where is the ECE department?\"", kn: 'ನಮಸ್ಕಾರ! ನಾನು ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ‌ನ ಕ್ಯಾಂಪಸ್‌ವೇ ಸಹಾಯಕ. "ಗ್ರಂಥಾಲಯ ಎಲ್ಲಿದೆ?" ಎಂದು ಕೇಳಿ.', hi: 'नमस्ते! मैं आरएनएसआईटी का कैंपसवे सहायक हूं. "पुस्तकालय कहां है?" पूछें।' },
  'ai.notFound': { en: "I couldn't find that location. Try asking about the library, canteen, a department block, or any facility.", kn: 'ಆ ಸ್ಥಳ ನನಗೆ ಸಿಗಲಿಲ್ಲ. ಗ್ರಂಥಾಲಯ, ಅಪ್ಪಣೆ ಅಥವಾ ಇಲಾಖೆ ಬಗ್ಗೆ ಕೇಳಿ.', hi: 'वह स्थान नहीं मिला. पुस्तकालय, कैंटीन या विभाग के बारे में पूछें।' },
  'ai.whereIs': { en: 'is on the campus map', kn: 'ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆಯಲ್ಲಿದೆ', hi: 'कैंपस मैप पर है' },
  'ai.walkTime': { en: 'min walk from the Main Gate', kn: 'ನಿಮಿಷ ಮುಖ್ಯ ದ್ವಾರದಿಂದ', hi: 'मिनट पैदल मुख्य गेट से' },
  'ai.viewDetails': { en: 'View details', kn: 'ವಿವರ ನೋಡಿ', hi: 'विवरण देखें' },
  'ai.navigateTo': { en: 'Navigate here', kn: 'ಇಲ್ಲಿಗೆ ನ್ಯಾವಿಗೇಟ್', hi: 'यहां नेविगेट करें' },
  'ai.send': { en: 'Send', kn: 'ಕಳುಹಿಸಿ', hi: 'भेजें' },
  'ai.you': { en: 'You', kn: 'ನೀವು', hi: 'आप' },

  // Footer
  'footer.tagline': { en: 'The smart way to find buildings, classrooms, labs and facilities across the RNSIT campus — built for students, faculty and visitors.', kn: 'ಆರ್‌ಎನ್‌ಎಸ್‌ಐಟಿ ಕ್ಯಾಂಪಸ್‌ನಲ್ಲಿ ಕಟ್ಟಡಗಳು, ತರಗತಿ ಕೋಣೆಗಳು ಮತ್ತು ಸೌಲಭ್ಯಗಳನ್ನು ಹುಡುಕುವ ಸ್ಮಾರ್ಟ್ ವಿಧಾನ.', hi: 'आरएनएसआईटी कैंपस में भवन, कक्षाएं, लैब और सुविधाएं खोजने का स्मार्ट तरीका।' },
  'footer.explore': { en: 'Explore', kn: 'ಅನ್ವೇಷಿಸಿ', hi: 'एक्सप्लोर' },
  'footer.about': { en: 'About CampusWay', kn: 'ಕ್ಯಾಂಪಸ್‌ವೇ ಬಗ್ಗೆ', hi: 'कैंपसवे के बारे में' },
  'footer.aboutText': {
    en: 'CampusWay is a campus map and searchable directory built to help students, staff and visitors find their way with clear, source-backed location information.',
    kn: 'ವಿದ್ಯಾರ್ಥಿಗಳು, ಸಿಬ್ಬಂದಿ ಮತ್ತು ಸಂದರ್ಶಕರು ಸ್ಪಷ್ಟ ಮೂಲಾಧಾರಿತ ಸ್ಥಳ ಮಾಹಿತಿಯೊಂದಿಗೆ ದಾರಿ ಕಂಡುಕೊಳ್ಳಲು ಕ್ಯಾಂಪಸ್‌ವೇ ನಕ್ಷೆ ಮತ್ತು ಹುಡುಕಬಹುದಾದ ಡೈರೆಕ್ಟರಿಯನ್ನು ಒದಗಿಸುತ್ತದೆ.',
    hi: 'कैंपसवे छात्रों, कर्मचारियों और आगंतुकों को स्रोत-आधारित स्थान जानकारी के साथ रास्ता खोजने में मदद करने के लिए बनाया गया कैंपस मैप और खोज योग्य डायरेक्टरी है.',
  },
  'footer.note': { en: 'Survey pins are reference points; unverified traces are not walking directions.', kn: 'ಸಮೀಕ್ಷಾ ಪಿನ್‌ಗಳು ಉಲ್ಲೇಖ ಬಿಂದುಗಳು; ಪರಿಶೀಲಿಸದ ಟ್ರ್ಯಾಕ್‌ಗಳು ನಡೆದು ಹೋಗುವ ದಿಕ್ಕುಗಳಲ್ಲ.', hi: 'सर्वे पिन संदर्भ बिंदु हैं; अपुष्ट ट्रैक पैदल दिशा-निर्देश नहीं हैं।' },
  'footer.rights': { en: 'Smart Campus Navigation Platform', kn: 'ಸ್ಮಾರ್ಟ್ ಕ್ಯಾಂಪಸ್ ನ್ಯಾವಿಗೇಶನ್ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್', hi: 'स्मार्ट कैंपस नेविगेशन प्लेटफॉर्म' },

  // Categories
  'cat.Academic Blocks': { en: 'Academic Blocks', kn: 'ಶೈಕ್ಷಣಿಕ ಬ್ಲಾಕ್‌ಗಳು', hi: 'शैक्षणिक ब्लॉक' },
  'cat.Labs': { en: 'Labs', kn: 'ಪ್ರಯೋಗಾಲಯಗಳು', hi: 'प्रयोगशालाएं' },
  'cat.Library': { en: 'Library', kn: 'ಗ್ರಂಥಾಲಯ', hi: 'पुस्तकालय' },
  'cat.Canteen': { en: 'Canteen', kn: 'ಅಪ್ಪಣೆ', hi: 'कैंटीन' },
  'cat.Facilities': { en: 'Facilities', kn: 'ಸೌಲಭ್ಯಗಳು', hi: 'सुविधाएं' },

  // Explore navigation map and planner
  'explore.mapHeading': { en: 'Campus map & walking directions', kn: 'ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆ ಮತ್ತು ನಡಿಗೆ ದಿಕ್ಕುಗಳು', hi: 'कैंपस मैप और पैदल दिशा-निर्देश' },
  'explore.legend': { en: 'Map legend', kn: 'ನಕ್ಷೆ ಸೂಚನೆ', hi: 'मैप संकेत' },
  'explore.legendCampusPoint': { en: 'Campus point', kn: 'ಕ್ಯಾಂಪಸ್ ಬಿಂದು', hi: 'कैंपस पॉइंट' },
  'explore.legendRoute': { en: 'Walking route', kn: 'ನಡಿಗೆ ಮಾರ್ಗ', hi: 'पैदल मार्ग' },
  'explore.legendTrace': { en: 'Provisional survey trace — not routed', kn: 'ತಾತ್ಕಾಲಿಕ ಸಮೀಕ್ಷಾ ಗುರುತು — ಮಾರ್ಗವಲ್ಲ', hi: 'अस्थायी सर्वे ट्रेस — रूट नहीं' },
  'explore.showTrace': { en: 'Show provisional survey trace', kn: 'ತಾತ್ಕಾಲಿಕ ಸಮೀಕ್ಷಾ ಗುರುತನ್ನು ತೋರಿಸಿ', hi: 'अस्थायी सर्वे ट्रेस दिखाएं' },
  'explore.traceNote': {
    en: 'The recorded walking survey is drawn as a dashed trace. Routing uses verified graph edges only; surveyed segments that failed geometry checks or still need manual verification are never routed.',
    kn: 'ದಾಖಲಿಸಿದ ನಡಿಗೆ ಸಮೀಕ್ಷೆಯನ್ನು ಚುಕ್ಕೆಗಳ ಗುರುತಾಗಿ ತೋರಿಸಲಾಗಿದೆ. ಮಾರ್ಗಕ್ಕಾಗಿ ಪರಿಶೀಲಿತ ಗ್ರಾಫ್ ಅಂಚುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ಜ್ಯಾಮಿತಿ ಪರಿಶೀಲನೆಯಲ್ಲಿ ವಿಫಲವಾದ ಅಥವಾ ಕೈಯಿಂದ ಪರಿಶೀಲನೆ ಬೇಕಾದ ಸಮೀಕ್ಷಿತ ಭಾಗಗಳನ್ನು ಎಂದಿಗೂ ಮಾರ್ಗಕ್ಕೆ ಬಳಸುವುದಿಲ್ಲ.',
    hi: 'रिकॉर्ड किया गया पैदल सर्वे एक धराशायी ट्रेस के रूप में दिखता है। रूटिंग के लिए केवल सत्यापित ग्राफ़ किनारों का उपयोग होता है; ज्यामिति जाँच में विफल या मैन्युअल सत्यापन की ज़रूरत वाले सर्वे खंडों को कभी रूट नहीं किया जाता।',
  },
  'explore.destinationNoGps': { en: 'This destination is named on the campus plan, but no GPS point was supplied.', kn: 'ಈ ಗಮ್ಯಸ್ಥಾನವು ಕ್ಯಾಂಪಸ್ ಯೋಜನೆಯಲ್ಲಿ ಹೆಸರಿಸಲಾಗಿದೆ, ಆದರೆ GPS ಬಿಂದುವನ್ನು ನೀಡಿಲ್ಲ.', hi: 'यह गंतव्य कैंपस प्लान पर नामित है, लेकिन कोई GPS बिंदु नहीं दिया गया है।' },
  'explore.destinationSurveyNote': { en: 'This pin is based on a surveyed waypoint. The exact entrance has not been field-verified.', kn: 'ಈ ಪಿನ್ ಸಮೀಕ್ಷಿತ ವೇಪಾಯಿಂಟ್ ಆಧರಿಸಿದೆ. ನಿಖರವಾದ ಪ್ರವೇಶದ್ವಾರವನ್ನು ಸ್ಥಳದಲ್ಲಿ ಪರಿಶೀಲಿಸಿಲ್ಲ.', hi: 'यह पिन एक सर्वे किए गए वेपॉइंट पर आधारित है। सटीक प्रवेश द्वार का मैदानी सत्यापन नहीं हुआ है।' },
  'explore.clearDestination': { en: 'Clear destination', kn: 'ಗಮ್ಯಸ್ಥಾನ ತೆರವುಗೊಳಿಸಿ', hi: 'गंतव्य हटाएं' },
  'explore.searchHint': { en: 'Search common names or abbreviations; each result points to one canonical destination.', kn: 'ಸಾಮಾನ್ಯ ಹೆಸರುಗಳು ಅಥವಾ ಸಂಕ್ಷೇಪಗಳನ್ನು ಹುಡುಕಿ; ಪ್ರತಿ ಫಲಿತಾಂಶವೂ ಒಂದೇ ಅಧಿಕೃತ ಗಮ್ಯಸ್ಥಾನಕ್ಕೆ ಸೂಚಿಸುತ್ತದೆ.', hi: 'सामान्य नाम या संक्षेप खोजें; हर परिणाम एक ही मानक गंतव्य की ओर इशारा करता है।' },
  'explore.searchAria': { en: 'Search campus destinations', kn: 'ಕ್ಯಾಂಪಸ್ ಗಮ್ಯಸ್ಥಾನಗಳನ್ನು ಹುಡುಕಿ', hi: 'कैंपस गंतव्य खोजें' },
  'explore.searchResults': { en: 'Search results', kn: 'ಹುಡುಕಾಟ ಫಲಿತಾಂಶಗಳು', hi: 'खोज परिणाम' },
  'explore.surveyedPoint': { en: 'Surveyed map point', kn: 'ಸಮೀಕ್ಷಿತ ನಕ್ಷೆ ಬಿಂದು', hi: 'सर्वे किया गया मैप बिंदु' },
  'explore.planNamedNoGps': { en: 'Named on campus plan · no GPS point', kn: 'ಕ್ಯಾಂಪಸ್ ಯೋಜನೆಯಲ್ಲಿ ಹೆಸರು · GPS ಬಿಂದು ಇಲ್ಲ', hi: 'कैंपस प्लान पर नामित · कोई GPS बिंदु नहीं' },
  'explore.planNameNoGps': { en: 'Campus plan name · no GPS point', kn: 'ಕ್ಯಾಂಪಸ್ ಯೋಜನೆ ಹೆಸರು · GPS ಬಿಂದು ಇಲ್ಲ', hi: 'कैंपस प्लान नाम · कोई GPS बिंदु नहीं' },
  'explore.planCopy': {
    en: 'Routes prefer the verified CampusWay pedestrian graph for on-campus walking. Mapbox walking directions cover paths outside the verified network and can combine with the graph when both ends connect reliably. Destinations without a verified access point are never connected by guesswork.',
    kn: 'ಕ್ಯಾಂಪಸ್‌ನೊಳಗಿನ ನಡಿಗೆಗಾಗಿ ಮಾರ್ಗಗಳು ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್‌ಗೆ ಆದ್ಯತೆ ನೀಡುತ್ತವೆ. ಪರಿಶೀಲಿತ ಜಾಲದ ಹೊರಗಿನ ಮಾರ್ಗಗಳಿಗೆ Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳು ಬಳಕೆಯಾಗುತ್ತವೆ ಮತ್ತು ಎರಡೂ ತುದಿಗಳು ವಿಶ್ವಾಸಾರ್ಹವಾಗಿ ಸಂಪರ್ಕಗೊಂಡಾಗ ಗ್ರಾಫ್‌ನೊಂದಿಗೆ ಸೇರಬಹುದು. ಪರಿಶೀಲಿತ ಪ್ರವೇಶ ಬಿಂದು ಇಲ್ಲದ ಗಮ್ಯಸ್ಥಾನಗಳನ್ನು ಊಹೆಯಿಂದ ಸಂಪರ್ಕಿಸುವುದಿಲ್ಲ.',
    hi: 'कैंपस के अंदर पैदल मार्ग के लिए रूट सत्यापित CampusWay पैदल ग्राफ़ को प्राथमिकता देते हैं। सत्यापित नेटवर्क के बाहर के हिस्सों के लिए Mapbox पैदल दिशा-निर्देश इस्तेमाल होते हैं और दोनों सिरे भरोसेमंद तरीके से जुड़ें तो ग्राफ़ के साथ जुड़ सकते हैं। जिन गंतव्यों का सत्यापित प्रवेश बिंदु नहीं है, उन्हें अनुमान से नहीं जोड़ा जाता।',
  },
  'explore.startingPoint': { en: 'Starting point', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳ', hi: 'शुरुआती बिंदु' },
  'explore.myGps': { en: 'My current GPS location', kn: 'ನನ್ನ ಪ್ರಸ್ತುತ GPS ಸ್ಥಳ', hi: 'मेरा वर्तमान GPS स्थान' },
  'explore.gpsNeededHint': { en: 'Turn on live GPS before requesting a route from your current position.', kn: 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳದಿಂದ ಮಾರ್ಗ ಕೇಳುವ ಮೊದಲು ಲೈವ್ GPS ಆನ್ ಮಾಡಿ.', hi: 'अपनी वर्तमान स्थिति से मार्ग मांगने से पहले लाइव GPS चालू करें।' },
  'explore.destinationLabel': { en: 'Destination', kn: 'ಗಮ್ಯಸ್ಥಾನ', hi: 'गंतव्य' },
  'explore.swap': { en: 'Swap', kn: 'ಬದಲಿಸಿ', hi: 'बदलें' },
  'explore.swapAria': { en: 'Swap starting point and destination', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳ ಮತ್ತು ಗಮ್ಯಸ್ಥಾನವನ್ನು ಬದಲಿಸಿ', hi: 'शुरुआती बिंदु और गंतव्य बदलें' },
  'explore.swapTitle': { en: 'Choose a campus starting point to swap', kn: 'ಬದಲಿಸಲು ಕ್ಯಾಂಪಸ್ ಪ್ರಾರಂಭ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ', hi: 'बदलने के लिए कैंपस शुरुआती बिंदु चुनें' },
  'explore.chooseDestination': { en: 'Choose a destination', kn: 'ಗಮ್ಯಸ್ಥಾನ ಆಯ್ಕೆಮಾಡಿ', hi: 'गंतव्य चुनें' },
  'explore.findingRoute': { en: 'Finding walking route…', kn: 'ನಡಿಗೆ ಮಾರ್ಗ ಹುಡುಕಲಾಗುತ್ತಿದೆ…', hi: 'पैदल मार्ग खोजा जा रहा है…' },
  'explore.getRoute': { en: 'Get walking route', kn: 'ನಡಿಗೆ ಮಾರ್ಗ ಪಡೆಯಿರಿ', hi: 'पैदल मार्ग पाएं' },
  'explore.resetPlanner': { en: 'Reset route planner', kn: 'ಮಾರ್ಗ ಯೋಜಕವನ್ನು ಮರುಹೊಂದಿಸಿ', hi: 'रूट प्लानर रीसेट करें' },
  'explore.reset': { en: 'Reset', kn: 'ಮರುಹೊಂದಿಸಿ', hi: 'रीसेट' },
  'explore.stopGps': { en: 'Stop live GPS', kn: 'ಲೈವ್ GPS ನಿಲ್ಲಿಸಿ', hi: 'लाइव GPS बंद करें' },
  'explore.useGps': { en: 'Use live GPS location', kn: 'ಲೈವ್ GPS ಸ್ಥಳ ಬಳಸಿ', hi: 'लाइव GPS स्थान उपयोग करें' },
  'explore.gpsActive': { en: 'Live GPS active · ±{accuracy} m accuracy.', kn: 'ಲೈವ್ GPS ಸಕ್ರಿಯ · ±{accuracy} ಮೀ ನಿಖರತೆ.', hi: 'लाइव GPS सक्रिय · ±{accuracy} मीटर सटीकता।' },
  'explore.gpsWaiting': { en: 'Waiting for a GPS fix…', kn: 'GPS ಸ್ಥಿರೀಕರಣಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ…', hi: 'GPS फ़िक्स की प्रतीक्षा है…' },
  'explore.gpsPrivacy': { en: 'Your position is requested only after you activate GPS and is kept in this browser session.', kn: 'ನೀವು GPS ಸಕ್ರಿಯಗೊಳಿಸಿದ ನಂತರವೇ ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಕೇಳಲಾಗುತ್ತದೆ ಮತ್ತು ಅದು ಈ ಬ್ರೌಸರ್ ಅವಧಿಯಲ್ಲಿ ಮಾತ್ರ ಇರುತ್ತದೆ.', hi: 'आपकी स्थिति केवल GPS सक्रिय करने के बाद मांगी जाती है और इसी ब्राउज़र सत्र में रहती है।' },
  'explore.recenter': { en: 'Recenter map on me', kn: 'ನಕ್ಷೆಯನ್ನು ನನ್ನ ಸ್ಥಳಕ್ಕೆ ಕೇಂದ್ರೀಕರಿಸಿ', hi: 'मैप को मेरे स्थान पर केंद्रित करें' },
  'explore.campusLocations': { en: 'Campus locations', kn: 'ಕ್ಯಾಂಪಸ್ ಸ್ಥಳಗಳು', hi: 'कैंपस स्थान' },
  'explore.destinationsCount': { en: '{count} destinations', kn: '{count} ಗಮ್ಯಸ್ಥಾನಗಳು', hi: '{count} गंतव्य' },

  // Navigation guidance panel
  'nav.panel.title': { en: 'Walking guidance', kn: 'ನಡಿಗೆ ಮಾರ್ಗದರ್ಶನ', hi: 'पैदल मार्गदर्शन' },
  'nav.source.mapbox': { en: 'Mapbox walking directions', kn: 'Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳು', hi: 'Mapbox पैदल दिशा-निर्देश' },
  'nav.source.graph': { en: 'Verified CampusWay pedestrian graph', kn: 'ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್', hi: 'सत्यापित CampusWay पैदल ग्राफ़' },
  'nav.source.graphRoute': { en: 'Verified graph route', kn: 'ಪರಿಶೀಲಿಸಿದ ಗ್ರಾಫ್ ಮಾರ್ಗ', hi: 'सत्यापित ग्राफ़ मार्ग' },
  'nav.source.mapboxRoute': { en: 'Mapbox walking', kn: 'Mapbox ನಡಿಗೆ', hi: 'Mapbox पैदल' },
  'nav.subtitle.to': { en: 'To {destination} · {source}', kn: '{destination} ಗೆ · {source}', hi: '{destination} तक · {source}' },
  'nav.subtitle.noRoute': { en: 'Mapbox walking directions — currently the only available routing provider', kn: 'Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳು — ಪ್ರಸ್ತುತ ಲಭ್ಯವಿರುವ ಏಕೈಕ ಮಾರ್ಗ ಸೇವೆ', hi: 'Mapbox पैदल दिशा-निर्देश — वर्तमान में एकमात्र उपलब्ध रूटिंग प्रदाता' },
  'nav.clearRoute': { en: 'Clear route', kn: 'ಮಾರ್ಗ ತೆರವುಗೊಳಿಸಿ', hi: 'मार्ग हटाएं' },
  'nav.findingRoute': { en: 'Finding a walking route and turn-by-turn directions…', kn: 'ನಡಿಗೆ ಮಾರ್ಗ ಮತ್ತು ಹಂತ-ಹಂತದ ದಿಕ್ಕುಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ…', hi: 'पैदल मार्ग और चरण-दर-चरण दिशा-निर्देश खोजे जा रहे हैं…' },
  'nav.arrivedTitle': { en: 'You have arrived', kn: 'ನೀವು ತಲುಪಿದ್ದೀರಿ', hi: 'आप पहुंच गए हैं' },
  'nav.arrivedAt': { en: 'Arrived at {destination}.', kn: '{destination} ತಲುಪಿದ್ದೀರಿ.', hi: '{destination} पर पहुंच गए।' },
  'nav.yourDestination': { en: 'your destination', kn: 'ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನ', hi: 'आपका गंतव्य' },
  'nav.navigating': { en: 'Navigating', kn: 'ನ್ಯಾವಿಗೇಶನ್ ನಡೆಯುತ್ತಿದೆ', hi: 'नेविगेशन जारी है' },
  'nav.percentComplete': { en: '{percent}% complete', kn: '{percent}% ಪೂರ್ಣ', hi: '{percent}% पूर्ण' },
  'nav.routeProgress': { en: 'Route progress', kn: 'ಮಾರ್ಗದ ಪ್ರಗತಿ', hi: 'मार्ग की प्रगति' },
  'nav.remaining': { en: '{distance} remaining', kn: '{distance} ಬಾಕಿ', hi: '{distance} शेष' },
  'nav.timeLeft': { en: '{time} left', kn: '{time} ಬಾಕಿ', hi: '{time} शेष' },
  'nav.next': { en: 'Next', kn: 'ಮುಂದಿನದು', hi: 'अगला' },
  'nav.continue': { en: 'Continue', kn: 'ಮುಂದುವರಿಸಿ', hi: 'जारी रखें' },
  'nav.inDistance': { en: 'in {distance}', kn: '{distance} ನಂತರ', hi: '{distance} में' },
  'nav.now': { en: 'Now: {instruction}', kn: 'ಈಗ: {instruction}', hi: 'अभी: {instruction}' },
  'nav.waitingGps': { en: 'Waiting for live GPS…', kn: 'ಲೈವ್ GPS ಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ…', hi: 'लाइव GPS की प्रतीक्षा है…' },
  'nav.waitingGpsHint': { en: 'Allow location access and keep this page open while you walk.', kn: 'ನಡೆಯುವಾಗ ಸ್ಥಳದ ಅನುಮತಿ ನೀಡಿ ಮತ್ತು ಈ ಪುಟವನ್ನು ತೆರೆದಿಡಿ.', hi: 'चलते समय स्थान की अनुमति दें और यह पृष्ठ खुला रखें।' },
  'nav.stopNavigation': { en: 'Stop navigation', kn: 'ನ್ಯಾವಿಗೇಶನ್ ನಿಲ್ಲಿಸಿ', hi: 'नेविगेशन रोकें' },
  'nav.startNavigation': { en: 'Start live navigation', kn: 'ಲೈವ್ ನ್ಯಾವಿಗೇಶನ್ ಪ್ರಾರಂಭಿಸಿ', hi: 'लाइव नेविगेशन शुरू करें' },
  'nav.navigateAgain': { en: 'Navigate again', kn: 'ಮತ್ತೆ ನ್ಯಾವಿಗೇಟ್ ಮಾಡಿ', hi: 'फिर से नेविगेट करें' },
  'nav.startHint.hasPosition': { en: 'Uses live GPS, moves the map with you, announces turns, detects arrival, and recalculates if you leave the route.', kn: 'ಲೈವ್ GPS ಬಳಸುತ್ತದೆ, ನಿಮ್ಮೊಂದಿಗೆ ನಕ್ಷೆಯನ್ನು ಚಲಿಸುತ್ತದೆ, ತಿರುವುಗಳನ್ನು ಘೋಷಿಸುತ್ತದೆ, ತಲುಪುವಿಕೆ ಪತ್ತೆಹಚ್ಚುತ್ತದೆ ಮತ್ತು ಮಾರ್ಗ ಬಿಟ್ಟರೆ ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡುತ್ತದೆ.', hi: 'लाइव GPS का उपयोग करता है, नक्शा आपके साथ चलाता है, मोड़ बताता है, पहुंचने का पता लगाता है और मार्ग छूटने पर दोबारा गणना करता है।' },
  'nav.startHint.noPosition': { en: 'Starts live GPS tracking when you begin, then follows your position and announces turns as you walk.', kn: 'ಪ್ರಾರಂಭಿಸಿದಾಗ ಲೈವ್ GPS ಟ್ರ್ಯಾಕಿಂಗ್ ಪ್ರಾರಂಭವಾಗುತ್ತದೆ, ನಂತರ ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಅನುಸರಿಸಿ ನಡೆಯುವಾಗ ತಿರುವುಗಳನ್ನು ಘೋಷಿಸುತ್ತದೆ.', hi: 'शुरू करने पर लाइव GPS ट्रैकिंग शुरू होती है, फिर यह आपकी स्थिति का अनुसरण करती है और चलते समय मोड़ बताती है।' },
  'nav.voiceGuidance': { en: 'Voice guidance', kn: 'ಧ್ವನಿ ಮಾರ್ಗದರ್ಶನ', hi: 'वॉइस मार्गदर्शन' },
  'nav.unmuteVoice': { en: 'Unmute voice', kn: 'ಧ್ವನಿ ಆನ್ ಮಾಡಿ', hi: 'आवाज़ चालू करें' },
  'nav.muteVoice': { en: 'Mute voice', kn: 'ಧ್ವನಿ ಆಫ್ ಮಾಡಿ', hi: 'आवाज़ बंद करें' },
  'nav.voiceLanguage': { en: 'Voice guidance language', kn: 'ಧ್ವನಿ ಮಾರ್ಗದರ್ಶನದ ಭಾಷೆ', hi: 'वॉइस मार्गदर्शन की भाषा' },
  'nav.voiceAuto': { en: 'Match app language', kn: 'ಆ್ಯಪ್ ಭಾಷೆಗೆ ಅನುಗುಣವಾಗಿ', hi: 'ऐप की भाषा के अनुसार' },
  'nav.voiceUnsupported': { en: 'Voice guidance is not supported in this browser.', kn: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಮಾರ್ಗದರ್ಶನ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.', hi: 'इस ब्राउज़र में वॉइस मार्गदर्शन समर्थित नहीं है।' },
  'nav.voiceHint': { en: "Turn prompts play in English, हिंदी, or ಕನ್ನಡ using your device's speech voices.", kn: 'ತಿರುವು ಸೂಚನೆಗಳನ್ನು ನಿಮ್ಮ ಸಾಧನದ ಧ್ವನಿಗಳ ಮೂಲಕ ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿಸಲಾಗುತ್ತದೆ.', hi: 'मोड़ के निर्देश आपके डिवाइस की स्पीच आवाज़ों से अंग्रेज़ी, हिंदी या कन्नड़ में सुनाए जाते हैं।' },
  'nav.turnByTurn': { en: 'Turn-by-turn directions', kn: 'ಹಂತ-ಹಂತದ ದಿಕ್ಕುಗಳು', hi: 'चरण-दर-चरण दिशा-निर्देश' },

  // Navigation route messages and notices
  'nav.route.mapboxMissingToken': { en: 'Mapbox is not configured.', kn: 'Mapbox ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ.', hi: 'Mapbox कॉन्फ़िगर नहीं है।' },
  'nav.route.mapboxNoRoute': { en: 'Mapbox walking directions found no walking route for these points.', kn: 'ಈ ಬಿಂದುಗಳಿಗೆ Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳಿಗೆ ಯಾವುದೇ ನಡಿಗೆ ಮಾರ್ಗ ಸಿಗಲಿಲ್ಲ.', hi: 'Mapbox पैदल दिशा-निर्देशों को इन बिंदुओं के लिए कोई पैदल मार्ग नहीं मिला।' },
  'nav.route.mapboxUnsuitable': { en: 'Mapbox walking directions could not find a suitable route within the campus endpoint and detour tolerances.', kn: 'ಕ್ಯಾಂಪಸ್ ಎಂಡ್‌ಪಾಯಿಂಟ್ ಮತ್ತು ಡಿಟೂರ್ ಮಿತಿಗಳ ಒಳಗೆ Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳಿಗೆ ಸೂಕ್ತ ಮಾರ್ಗ ಸಿಗಲಿಲ್ಲ.', hi: 'Mapbox पैदल दिशा-निर्देश कैंपस एंडपॉइंट और डिटौर सीमाओं के भीतर उपयुक्त मार्ग नहीं ढूंढ सके।' },
  'nav.route.mapboxNetwork': { en: 'Mapbox walking directions could not be reached. Check your connection and try again.', kn: 'Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳನ್ನು ತಲುಪಲಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'Mapbox पैदल दिशा-निर्देशों तक पहुंचा नहीं जा सका। कनेक्शन जांचें और फिर कोशिश करें।' },
  'nav.route.mapboxApiError': { en: 'Mapbox walking directions are unavailable right now.', kn: 'Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳು ಈಗ ಲಭ್ಯವಿಲ್ಲ.', hi: 'Mapbox पैदल दिशा-निर्देश अभी उपलब्ध नहीं हैं।' },
  'nav.route.fallbackEndpointsUnavailable': {
    en: 'A route starting from live GPS cannot enter the verified CampusWay graph without a surveyed connection at that point.',
    kn: 'ಲೈವ್ GPS ನಿಂದ ಪ್ರಾರಂಭವಾಗುವ ಮಾರ್ಗವು ಆ ಬಿಂದುವಿನಲ್ಲಿ ಸಮೀಕ್ಷಿತ ಸಂಪರ್ಕವಿಲ್ಲದೆ ಪರಿಶೀಲಿಸಿದ CampusWay ಗ್ರಾಫ್ ಪ್ರವೇಶಿಸಲಾಗದು.',
    hi: 'लाइव GPS से शुरू होने वाला मार्ग उस बिंदु पर सर्वे किए गए कनेक्शन के बिना सत्यापित CampusWay ग्राफ़ में प्रवेश नहीं कर सकता।',
  },
  'nav.route.fallbackNoVerifiedEdges': {
    en: 'The verified CampusWay pedestrian graph has no verified pedestrian edges yet, so graph fallback is not possible. Mapbox is currently the only available routing provider.',
    kn: 'ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್‌ನಲ್ಲಿ ಇನ್ನೂ ಯಾವುದೇ ಪರಿಶೀಲಿತ ಪಾದಚಾರಿ ಅಂಚುಗಳಿಲ್ಲ, ಆದ್ದರಿಂದ ಗ್ರಾಫ್ ಫಾಲ್‌ಬ್ಯಾಕ್ ಸಾಧ್ಯವಿಲ್ಲ. Mapbox ಪ್ರಸ್ತುತ ಲಭ್ಯವಿರುವ ಏಕೈಕ ಮಾರ್ಗ ಸೇವೆಯಾಗಿದೆ.',
    hi: 'सत्यापित CampusWay पैदल ग्राफ़ में अभी कोई सत्यापित पैदल किनारा नहीं है, इसलिए ग्राफ़ फ़ॉलबैक संभव नहीं है। Mapbox वर्तमान में एकमात्र उपलब्ध रूटिंग प्रदाता है।',
  },
  'nav.route.fallbackNoGraphRoute': { en: 'The verified CampusWay pedestrian graph does not connect these endpoints.', kn: 'ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಈ ಎಂಡ್‌ಪಾಯಿಂಟ್‌ಗಳನ್ನು ಸಂಪರ್ಕಿಸುವುದಿಲ್ಲ.', hi: 'सत्यापित CampusWay पैदल ग्राफ़ इन एंडपॉइंट को नहीं जोड़ता।' },
  'nav.route.fallbackCannotEnter': { en: 'The verified CampusWay pedestrian graph can only be entered from verified campus location endpoints.', kn: 'ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಅನ್ನು ಪರಿಶೀಲಿತ ಕ್ಯಾಂಪಸ್ ಸ್ಥಳ ಎಂಡ್‌ಪಾಯಿಂಟ್‌ಗಳಿಂದ ಮಾತ್ರ ಪ್ರವೇಶಿಸಬಹುದು.', hi: 'सत्यापित CampusWay पैदल ग्राफ़ में केवल सत्यापित कैंपस स्थान एंडपॉइंट से ही प्रवेश किया जा सकता है।' },
  'nav.route.unavailable': { en: '{mapbox} {fallback} No route is available right now.', kn: '{mapbox} {fallback} ಈಗ ಯಾವುದೇ ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ.', hi: '{mapbox} {fallback} अभी कोई मार्ग उपलब्ध नहीं है।' },
  'nav.route.graphNoteMissingToken': { en: 'Mapbox is not configured; using the verified CampusWay pedestrian graph. Only verified edges are used.', kn: 'Mapbox ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ; ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಬಳಸಲಾಗುತ್ತಿದೆ. ಪರಿಶೀಲಿತ ಅಂಚುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.', hi: 'Mapbox कॉन्फ़िगर नहीं है; सत्यापित CampusWay पैदल ग्राफ़ का उपयोग किया जा रहा है। केवल सत्यापित किनारों का उपयोग होता है।' },
  'nav.route.graphNoteNoRoute': { en: 'Mapbox walking directions found no walking route for these points; using the verified CampusWay pedestrian graph. Only verified edges are used.', kn: 'ಈ ಬಿಂದುಗಳಿಗೆ Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳಿಗೆ ಮಾರ್ಗ ಸಿಗಲಿಲ್ಲ; ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಬಳಸಲಾಗುತ್ತಿದೆ. ಪರಿಶೀಲಿತ ಅಂಚುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.', hi: 'Mapbox पैदल दिशा-निर्देशों को इन बिंदुओं के लिए मार्ग नहीं मिला; सत्यापित CampusWay पैदल ग्राफ़ का उपयोग किया जा रहा है। केवल सत्यापित किनारों का उपयोग होता है।' },
  'nav.route.graphNoteUnsuitable': { en: 'Mapbox walking directions were not suitable for these campus endpoints; using the verified CampusWay pedestrian graph. Only verified edges are used.', kn: 'ಈ ಕ್ಯಾಂಪಸ್ ಎಂಡ್‌ಪಾಯಿಂಟ್‌ಗಳಿಗೆ Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳು ಸೂಕ್ತವಾಗಿರಲಿಲ್ಲ; ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಬಳಸಲಾಗುತ್ತಿದೆ. ಪರಿಶೀಲಿತ ಅಂಚುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.', hi: 'इन कैंपस एंडपॉइंट के लिए Mapbox पैदल दिशा-निर्देश उपयुक्त नहीं थे; सत्यापित CampusWay पैदल ग्राफ़ का उपयोग किया जा रहा है। केवल सत्यापित किनारों का उपयोग होता है।' },
  'nav.route.graphNoteUnavailable': { en: 'Mapbox walking directions were unavailable; using the verified CampusWay pedestrian graph. Only verified edges are used.', kn: 'Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳು ಲಭ್ಯವಿರಲಿಲ್ಲ; ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಬಳಸಲಾಗುತ್ತಿದೆ. ಪರಿಶೀಲಿತ ಅಂಚುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.', hi: 'Mapbox पैदल दिशा-निर्देश उपलब्ध नहीं थे; सत्यापित CampusWay पैदल ग्राफ़ का उपयोग किया जा रहा है। केवल सत्यापित किनारों का उपयोग होता है।' },
  'nav.source.combinedRoute': { en: 'Verified graph + Mapbox walking', kn: 'ಪರಿಶೀಲಿಸಿದ ಗ್ರಾಫ್ + Mapbox ನಡಿಗೆ', hi: 'सत्यापित ग्राफ़ + Mapbox पैदल' },
  'nav.route.graphPrimaryNote': { en: 'Using the verified CampusWay pedestrian graph for this route. Only verified edges are used.', kn: 'ಈ ಮಾರ್ಗಕ್ಕಾಗಿ ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಬಳಸಲಾಗುತ್ತಿದೆ. ಪರಿಶೀಲಿತ ಅಂಚುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.', hi: 'इस मार्ग के लिए सत्यापित CampusWay पैदल ग्राफ़ का उपयोग किया जा रहा है। केवल सत्यापित किनारों का उपयोग होता है।' },
  'nav.route.combinedNote': { en: 'Using the verified CampusWay pedestrian graph on campus and Mapbox walking directions for the section outside it.', kn: 'ಕ್ಯಾಂಪಸ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್ ಮತ್ತು ಅದರ ಹೊರಗಿನ ಭಾಗಕ್ಕೆ Mapbox ನಡಿಗೆ ದಿಕ್ಕುಗಳನ್ನು ಬಳಸಲಾಗುತ್ತಿದೆ.', hi: 'कैंपस में सत्यापित CampusWay पैदल ग्राफ़ और उसके बाहर के हिस्से के लिए Mapbox पैदल दिशा-निर्देशों का उपयोग किया जा रहा है।' },
  'nav.route.fallbackOriginNotConnected': { en: 'The starting point could not be connected to the verified CampusWay pedestrian graph.', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿದ CampusWay ಪಾದಚಾರಿ ಗ್ರಾಫ್‌ಗೆ ಸಂಪರ್ಕಿಸಲಾಗಲಿಲ್ಲ.', hi: 'शुरुआती बिंदु को सत्यापित CampusWay पैदल ग्राफ़ से नहीं जोड़ा जा सका।' },
  'nav.route.fallbackOriginProvisional': { en: 'The starting point marker is {distance} m from the verified walkway; it is recorded as provisional access and needs manual verification.', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳದ ಗುರುತು ಪರಿಶೀಲಿತ ನಡಿಗೆ ಮಾರ್ಗದಿಂದ {distance} ಮೀ ದೂರದಲ್ಲಿದೆ; ಅದು ತಾತ್ಕಾಲಿಕ ಪ್ರವೇಶವಾಗಿ ದಾಖಲಾಗಿದೆ ಮತ್ತು ಕೈಯಿಂದ ಪರಿಶೀಲಿಸಬೇಕು.', hi: 'शुरुआती बिंदु का मार्कर सत्यापित पैदल मार्ग से {distance} मी दूर है; यह अस्थायी पहुंच के रूप में दर्ज है और इसे मैन्युअल सत्यापन चाहिए।' },
  'nav.route.fallbackOriginUnverified': { en: 'The starting point marker is {distance} m from the verified walkway and has no verified access connection.', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳದ ಗುರುತು ಪರಿಶೀಲಿತ ನಡಿಗೆ ಮಾರ್ಗದಿಂದ {distance} ಮೀ ದೂರದಲ್ಲಿದೆ ಮತ್ತು ಪರಿಶೀಲಿತ ಪ್ರವೇಶ ಸಂಪರ್ಕವಿಲ್ಲ.', hi: 'शुरुआती बिंदु का मार्कर सत्यापित पैदल मार्ग से {distance} मी दूर है और इसका कोई सत्यापित पहुंच कनेक्शन नहीं है।' },
  'nav.route.fallbackDestinationNotConnected': { en: 'No surveyed access point is recorded for this destination yet, so the verified CampusWay graph cannot route to it.', kn: 'ಈ ಗಮ್ಯಸ್ಥಾನಕ್ಕೆ ಇನ್ನೂ ಸಮೀಕ್ಷಿತ ಪ್ರವೇಶ ಬಿಂದು ದಾಖಲಾಗಿಲ್ಲ, ಆದ್ದರಿಂದ ಪರಿಶೀಲಿಸಿದ CampusWay ಗ್ರಾಫ್ ಇಲ್ಲಿಗೆ ಮಾರ್ಗ ಸಾಧ್ಯವಿಲ್ಲ.', hi: 'इस गंतव्य के लिए अभी कोई सर्वे किया गया प्रवेश बिंदु दर्ज नहीं है, इसलिए सत्यापित CampusWay ग्राफ़ यहाँ तक मार्ग नहीं बना सकता।' },
  'nav.route.fallbackDestinationProvisional': { en: 'The surveyed marker for this destination is {distance} m from the verified walkway; access is provisional and requires manual verification.', kn: 'ಈ ಗಮ್ಯಸ್ಥಾನದ ಸಮೀಕ್ಷಿತ ಗುರುತು ಪರಿಶೀಲಿತ ನಡಿಗೆ ಮಾರ್ಗದಿಂದ {distance} ಮೀ ದೂರದಲ್ಲಿದೆ; ಪ್ರವೇಶ ತಾತ್ಕಾಲಿಕವಾಗಿದೆ ಮತ್ತು ಕೈಯಿಂದ ಪರಿಶೀಲಿಸಬೇಕು.', hi: 'इस गंतव्य का सर्वे किया गया मार्कर सत्यापित पैदल मार्ग से {distance} मी दूर है; पहुंच अस्थायी है और मैन्युअल सत्यापन चाहती है।' },
  'nav.route.fallbackDestinationUnverified': { en: 'The surveyed marker for this destination is {distance} m from the verified walkway and has no verified access connection; manual verification is required.', kn: 'ಈ ಗಮ್ಯಸ್ಥಾನದ ಸಮೀಕ್ಷಿತ ಗುರುತು ಪರಿಶೀಲಿತ ನಡಿಗೆ ಮಾರ್ಗದಿಂದ {distance} ಮೀ ದೂರದಲ್ಲಿದೆ ಮತ್ತು ಪರಿಶೀಲಿತ ಪ್ರವೇಶ ಸಂಪರ್ಕವಿಲ್ಲ; ಕೈಯಿಂದ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.', hi: 'इस गंतव्य का सर्वे किया गया मार्कर सत्यापित पैदल मार्ग से {distance} मी दूर है और इसका कोई सत्यापित पहुंच कनेक्शन नहीं है; मैन्युअल सत्यापन आवश्यक है।' },
  'nav.error.destinationNoGps': { en: 'This destination has no surveyed GPS point, so no route can be calculated. Choose a destination with a surveyed GPS point.', kn: 'ಈ ಗಮ್ಯಸ್ಥಾನಕ್ಕೆ ಸಮೀಕ್ಷಿತ GPS ಬಿಂದು ಇಲ್ಲ, ಆದ್ದರಿಂದ ಮಾರ್ಗ ಲೆಕ್ಕಾಚಾರ ಮಾಡಲಾಗದು. ಸಮೀಕ್ಷಿತ GPS ಬಿಂದು ಇರುವ ಗಮ್ಯಸ್ಥಾನ ಆಯ್ಕೆಮಾಡಿ.', hi: 'इस गंतव्य का कोई सर्वे किया गया GPS बिंदु नहीं है, इसलिए मार्ग की गणना नहीं हो सकती। सर्वे किए गए GPS बिंदु वाला गंतव्य चुनें।' },
  'nav.error.gpsNeeded': { en: 'Turn on live GPS so the route can start from your current position.', kn: 'ಮಾರ್ಗವು ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳದಿಂದ ಪ್ರಾರಂಭವಾಗಲು ಲೈವ್ GPS ಆನ್ ಮಾಡಿ.', hi: 'मार्ग आपकी वर्तमान स्थिति से शुरू हो सके, इसके लिए लाइव GPS चालू करें।' },
  'nav.error.originNoGps': { en: 'The starting point has no surveyed GPS point, so no route can be calculated. Choose a starting point with a surveyed GPS point.', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳಕ್ಕೆ ಸಮೀಕ್ಷಿತ GPS ಬಿಂದು ಇಲ್ಲ, ಆದ್ದರಿಂದ ಮಾರ್ಗ ಲೆಕ್ಕಾಚಾರ ಮಾಡಲಾಗದು. ಸಮೀಕ್ಷಿತ GPS ಬಿಂದು ಇರುವ ಪ್ರಾರಂಭ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ.', hi: 'शुरुआती बिंदु का कोई सर्वे किया गया GPS बिंदु नहीं है, इसलिए मार्ग की गणना नहीं हो सकती। सर्वे किए गए GPS बिंदु वाला शुरुआती बिंदु चुनें।' },
  'nav.error.sameOriginDestination': { en: 'Choose a different starting point and destination.', kn: 'ಬೇರೆ ಪ್ರಾರಂಭ ಸ್ಥಳ ಮತ್ತು ಗಮ್ಯಸ್ಥಾನ ಆಯ್ಕೆಮಾಡಿ.', hi: 'अलग शुरुआती बिंदु और गंतव्य चुनें।' },
  'nav.error.routeCheckFailed': { en: 'We could not check a walking route right now. Check your connection and try again.', kn: 'ಈಗ ನಡಿಗೆ ಮಾರ್ಗವನ್ನು ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'हम अभी पैदल मार्ग की जांच नहीं कर सके। कनेक्शन जांचें और फिर कोशिश करें।' },
  'nav.notice.rerouting': { en: 'Off route. Recalculating from your current location…', kn: 'ಮಾರ್ಗದಿಂದ ದೂರ. ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳದಿಂದ ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡಲಾಗುತ್ತಿದೆ…', hi: 'मार्ग से भटक गए। आपकी वर्तमान स्थिति से पुनर्गणना की जा रही है…' },
  'nav.notice.routeUpdated': { en: 'Route updated from your current location.', kn: 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳದಿಂದ ಮಾರ್ಗ ನವೀಕರಿಸಲಾಗಿದೆ.', hi: 'आपकी वर्तमान स्थिति से मार्ग अपडेट किया गया।' },
  'nav.notice.rerouteFailed': { en: 'Could not recalculate a route right now. Follow the current route back or try again.', kn: 'ಈಗ ಮಾರ್ಗವನ್ನು ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡಲಾಗಲಿಲ್ಲ. ಪ್ರಸ್ತುತ ಮಾರ್ಗದಲ್ಲಿ ಮರಳಿ ನಡೆಯಿರಿ ಅಥವಾ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'अभी मार्ग की पुनर्गणना नहीं हो सकी। वर्तमान मार्ग पर वापस चलें या फिर कोशिश करें।' },
  'nav.gps.unsupported': { en: 'Live GPS is not supported in this browser.', kn: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಲೈವ್ GPS ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.', hi: 'इस ब्राउज़र में लाइव GPS समर्थित नहीं है।' },
  'nav.gps.permission_denied': { en: 'Location permission was denied. Allow GPS access in your browser settings to use live navigation.', kn: 'ಸ್ಥಳದ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಲೈವ್ ನ್ಯಾವಿಗೇಶನ್ ಬಳಸಲು ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ GPS ಪ್ರವೇಶಕ್ಕೆ ಅನುಮತಿ ನೀಡಿ.', hi: 'स्थान की अनुमति अस्वीकार कर दी गई। लाइव नेविगेशन के लिए ब्राउज़र सेटिंग्स में GPS एक्सेस की अनुमति दें।' },
  'nav.gps.position_unavailable': { en: 'Your location is unavailable right now. Move to an open area or try again.', kn: 'ನಿಮ್ಮ ಸ್ಥಳ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ತೆರೆದ ಜಾಗಕ್ಕೆ ಹೋಗಿ ಅಥವಾ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'आपकी स्थिति अभी उपलब्ध नहीं है। खुली जगह पर जाएं या फिर कोशिश करें।' },
  'nav.gps.timeout': { en: 'Getting your location timed out. Try again.', kn: 'ನಿಮ್ಮ ಸ್ಥಳ ಪಡೆಯುವುದು ಸಮಯ ಮೀರಿತು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'स्थान प्राप्त करने में समय समाप्त हो गया। फिर कोशिश करें।' },
  'nav.gps.unknown': { en: 'Live GPS is unavailable right now. Try again.', kn: 'ಲೈವ್ GPS ಈಗ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'लाइव GPS अभी उपलब्ध नहीं है। फिर कोशिश करें।' },

  // Map surface
  'map.loaderFallback': { en: 'Loading interactive map…', kn: 'ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…', hi: 'इंटरैक्टिव मैप लोड हो रहा है…' },
  'map.regionAria': { en: 'Interactive campus map', kn: 'ಸಂವಾದಾತ್ಮಕ ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆ', hi: 'इंटरैक्टिव कैंपस मैप' },
  'map.loading': { en: 'Loading Mapbox campus map…', kn: 'Mapbox ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…', hi: 'Mapbox कैंपस मैप लोड हो रहा है…' },
  'map.notConfigured': { en: 'Mapbox map is not configured', kn: 'Mapbox ನಕ್ಷೆ ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ', hi: 'Mapbox मैप कॉन्फ़िगर नहीं है' },
  'map.notConfiguredHint': { en: 'Add a public Mapbox token as VITE_MAPBOX_ACCESS_TOKEN to load the interactive campus map.', kn: 'ಸಂವಾದಾತ್ಮಕ ಕ್ಯಾಂಪಸ್ ನಕ್ಷೆಯನ್ನು ಲೋಡ್ ಮಾಡಲು VITE_MAPBOX_ACCESS_TOKEN ಆಗಿ ಸಾರ್ವಜನಿಕ Mapbox ಟೋಕನ್ ಸೇರಿಸಿ.', hi: 'इंटरैक्टिव कैंपस मैप लोड करने के लिए सार्वजनिक Mapbox टोकन को VITE_MAPBOX_ACCESS_TOKEN के रूप में जोड़ें।' },
  'map.startError': { en: 'The interactive map could not start in this browser.', kn: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸಂವಾದಾತ್ಮಕ ನಕ್ಷೆ ಪ್ರಾರಂಭವಾಗಲಿಲ್ಲ.', hi: 'इस ब्राउज़र में इंटरैक्टिव मैप शुरू नहीं हो सका।' },
  'map.tokenError': { en: 'Mapbox rejected the access token. Check that VITE_MAPBOX_ACCESS_TOKEN is a valid public token.', kn: 'Mapbox ಪ್ರವೇಶ ಟೋಕನ್ ತಿರಸ್ಕರಿಸಿದೆ. VITE_MAPBOX_ACCESS_TOKEN ಮಾನ್ಯವಾದ ಸಾರ್ವಜನಿಕ ಟೋಕನ್ ಆಗಿದೆಯೇ ಪರಿಶೀಲಿಸಿ.', hi: 'Mapbox ने एक्सेस टोकन अस्वीकार कर दिया। जांचें कि VITE_MAPBOX_ACCESS_TOKEN मान्य सार्वजनिक टोकन है।' },
  'map.viewMode': { en: 'Map view mode', kn: 'ನಕ್ಷೆ ವೀಕ್ಷಣಾ ಮೋಡ್', hi: 'मैप व्यू मोड' },
  'map.view2d': { en: '2D map view', kn: '2D ನಕ್ಷೆ ವೀಕ್ಷಣೆ', hi: '2D मैप व्यू' },
  'map.view3d': { en: '3D map view', kn: '3D ನಕ್ಷೆ ವೀಕ್ಷಣೆ', hi: '3D मैप व्यू' },
  'map.yourLocation': { en: 'Your current location', kn: 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳ', hi: 'आपकी वर्तमान स्थिति' },
  'map.roleDestination': { en: 'destination', kn: 'ಗಮ್ಯಸ್ಥಾನ', hi: 'गंतव्य' },
  'map.roleStart': { en: 'starting point', kn: 'ಪ್ರಾರಂಭ ಸ್ಥಳ', hi: 'शुरुआती बिंदु' },
  'map.markerAria': { en: '{name}. Open location details.', kn: '{name}. ಸ್ಥಳದ ವಿವರ ತೆರೆಯಿರಿ.', hi: '{name}। स्थान का विवरण खोलें।' },
  'map.markerAriaRole': { en: '{name}, {role}. Open location details.', kn: '{name}, {role}. ಸ್ಥಳದ ವಿವರ ತೆರೆಯಿರಿ.', hi: '{name}, {role}। स्थान का विवरण खोलें।' },
  'map.pinSurveyNote': { en: 'Surveyed map point. The building entrance and pedestrian connection have not been field-verified.', kn: 'ಸಮೀಕ್ಷಿತ ನಕ್ಷೆ ಬಿಂದು. ಕಟ್ಟಡದ ಪ್ರವೇಶದ್ವಾರ ಮತ್ತು ಪಾದಚಾರಿ ಸಂಪರ್ಕವನ್ನು ಸ್ಥಳದಲ್ಲಿ ಪರಿಶೀಲಿಸಿಲ್ಲ.', hi: 'सर्वे किया गया मैप बिंदु। भवन का प्रवेश द्वार और पैदल कनेक्शन मैदानी रूप से सत्यापित नहीं है।' },
  'map.pinVerifiedNote': { en: 'Verified campus coordinate.', kn: 'ಪರಿಶೀಲಿಸಿದ ಕ್ಯಾಂಪಸ್ ನಿರ್ದೇಶಾಂಕ.', hi: 'सत्यापित कैंपस निर्देशांक।' },
};

export function translate(key: string, lang: Language): string {
  return T[key]?.[lang] ?? T[key]?.en ?? key;
}

function resolveParam(value: MessageParams[string], lang: Language): string {
  return typeof value === 'object' ? formatMessage(value, lang) : String(value);
}

export function formatMessage(message: MessageDescriptor | null | undefined, lang: Language): string {
  if (!message) return '';
  const template = translate(message.key, lang);
  const params = message.params;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? resolveParam(params[name], lang) : match
  );
}
