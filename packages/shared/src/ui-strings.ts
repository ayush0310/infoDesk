/**
 * Default patient-app UI labels (Hinglish). A hospital can override any key per language via
 * Hospital.uiStrings, e.g. { "home.journey": { "hi-Latn": "Shuru karein" } }.
 * The admin app lists these keys so editors know what can be overridden.
 */
export const DEFAULT_UI_STRINGS = {
  'app.loading': 'Load ho raha hai…',
  'app.loadError': 'Jaankari load nahi hui. Internet check karke dobara koshish karein.',
  'app.retry': 'Dobara koshish karein',
  'app.offline': 'Internet nahi hai — purani jaankari dikha rahe hain',
  'app.notFound': 'Yeh page nahi mila',
  'nav.back': 'Peeche',
  'nav.home': 'Home',
  'header.emergency': 'Emergency',
  'home.journey': 'Naya marij – shuru karein',
  'home.doctors': 'Doctor',
  'home.facilities': 'Suvidhayein',
  'home.map': 'Naksha',
  'home.helpDesk': 'Help desk',
  'home.notices': 'Zaroori soochna',
  comingSoon: 'Yeh jald aa raha hai',
  'doctors.title': 'Doctor',
  'doctors.availableToday': 'Aaj available',
  'doctors.all': 'Sab doctor',
  'doctors.search': 'Naam ya bimari likhein',
  'doctors.today': 'Aaj',
  'doctors.onLeave': 'Aaj chhutti pe',
  'doctors.notToday': 'Aaj nahi baithte',
  'doctors.none': 'Abhi koi doctor ki jaankari nahi hai. Registration ya Help desk pe poochhein.',
  'doctors.noResults': 'Koi doctor nahi mila',
  'doctors.weekly': 'Hafte ka samay',
  'doctors.fee': 'Fees',
  'doctors.room': 'OPD kamra',
  'facilities.title': 'Suvidhayein',
  'facilities.empty': 'Is mein abhi kuch nahi hai',
  'facilities.timings': 'Samay',
  'facilities.call': 'Call karein',
  'location.where': 'Kahan hai',
  'location.showOnMap': 'Naksha pe dekhein',
  'helpDesk.title': 'Madad / Help desk',
  'helpDesk.call': 'Call karein',
  'helpDesk.opdTimings': 'OPD ka samay',
  'helpDesk.visitingHours': 'Mareez se milne ka samay',
  'helpDesk.address': 'Pata',
  'helpDesk.directions': 'Google Maps pe raasta',
  'helpDesk.askStaff': 'Koi bhi sawaal ho to hospital staff se poochhein.',
} as const;

export type UiStringKey = keyof typeof DEFAULT_UI_STRINGS;
