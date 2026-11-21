import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import {I18nManager} from 'react-native';
import {ar} from './ar';
import {en} from './en';
import {storage} from '../storage/Storage';

// Read saved language from storage (fallback to 'ar')
const savedLang = storage.getString('user_language') || 'ar';

// Activate RTL layout at the system level — without this, React Native's
// layout engine stays in LTR mode even when i18n strings are Arabic.
// forceRTL(true) makes flexDirection:'row' auto-reverse, textAlign default
// to 'right', and TextInput render RTL. On Android this takes effect
// immediately; on iOS it requires a restart (handled by the caller).
I18nManager.forceRTL(savedLang === 'ar');

i18n.use(initReactI18next).init({
  resources: {
    ar: {translation: ar},
    en: {translation: en},
  },
  lng: savedLang,
  fallbackLng: 'ar',
  interpolation: {escapeValue: false},
});

export default i18n;
