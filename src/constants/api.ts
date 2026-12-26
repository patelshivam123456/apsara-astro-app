import Constants from "expo-constants";
import { Platform } from "react-native";

const extra = Constants.expoConfig?.extra;
const defaults = __DEV__ || extra?.apiProfile ? extra : undefined;

function baseUrl(value: string | undefined, name: string) {
  if (!value?.trim()) throw new Error(`Missing EXPO_PUBLIC_${name}`);
  return value.trim().replace(/\/+$/, "");
}

export const API_BASE_URL = baseUrl(process.env.EXPO_PUBLIC_API_URL || defaults?.apiUrl, "API_URL");
export const ASTRO_API_BASE_URL = baseUrl(
  process.env.EXPO_PUBLIC_ASTRO_API_URL || API_BASE_URL, "ASTRO_API_URL"
);
export const TRANSACTION_API_BASE_URL = baseUrl(
  process.env.EXPO_PUBLIC_TRANSACTION_API_URL || API_BASE_URL, "TRANSACTION_API_URL"
);
const webUrl = baseUrl(process.env.EXPO_PUBLIC_WEB_URL || defaults?.webUrl, "WEB_URL");
export const NUMEROLOGY_PDF_BASE_URL = baseUrl(
  process.env.EXPO_PUBLIC_NUMEROLOGY_PDF_BASE_URL || webUrl, "NUMEROLOGY_PDF_BASE_URL"
);
const voiceWebOrigin = baseUrl(process.env.EXPO_PUBLIC_VOICE_PROXY_URL || webUrl, "VOICE_PROXY_URL");

export const VOICE_PROXY_URL = voiceWebOrigin + "/api/proxy/communication/voice/v1";
export const VOICE_INVITES_URL = voiceWebOrigin + "/api/voice-invites";

export const ENDPOINTS = {
  login: "/authorization/auth/login",
  signUp: "/authorization/auth/sign-up",
  createUser: "/authorization/auth/create-user",
  astrologerRegistration: "/authorization/auth/astrologer-registration",
  astrologerRegistrationOtpProcess: "/authorization/auth/astrologer-registration-otp-process",
  forgotPassword: "/authorization/auth/forgot-password",
  resetPassword: "/authorization/auth/reset-password",
  updatePassword: "/authorization/auth/update-password",
  refreshToken: "/authorization/auth/refresh-token",
  logout: "/authorization/auth/logout",
  clientProfile: Platform.OS === "web"
    ? "/authorization/client/profile-me"
    : `${webUrl}/api/proxy/authorization/client/profile-me`,
  updateClientProfile: Platform.OS === "web"
    ? "/authorization/client/update-profile-data"
    : `${webUrl}/api/proxy/authorization/client/update-profile-data`,
  deleteClientAccount: "/authorization/client/delete-account",
  deleteAstrologerAccount: "/authorization/astrologer/delete-account",
  updateOnlineStatus: "/authorization/astrologer/update-online-status",
  astrologerProfile: "/authorization/astrologer/profile-me",
  updateAstrologerProfile: `${webUrl}/api/proxy/authorization/astrologer/update-profile-data`,
  astrologerClients: "/authorization/astrologer/clients",
  downloadFile: "/authorization/file/download-file",
  astrologers: "/authorization/info/get-all-astrologers",
  loShuGrid: "/astrology-services/home-page/lo-shu-grid",
  vedicGrid: "/astrology-services/home-page/vedic-grid",
  currentVedicGrid: "/astrology-services/home-page/generate-current-vedic-grid",
  pythagoreanGrid: "/astrology-services/home-page/pythagorean-grid-details",
  pythagoreanNameTable: "/astrology-services/home-page/numerology/pythagorean/name-table",
  pythagoreanRunningAgeAlphabet: "/astrology-services/home-page/api/numerology/pythagorean/running-age-alphabet",
  chaldeanNamePairEvents: "/astrology-services/home-page/api/numerology/chaldean/name-pair-events",
  chaldeanNameLetterAnalysisChart: "/astrology-services/home-page/api/numerology/chaldean/name-letter-analysis-chart",
  nameFrequencyNameChart: "/astrology-services/home-page/api/numerology/name-frequency/name-chart",
  compatibilityGrid: "/astrology-services/numerology/match-making/compatibility-grid",
  mobileNumerology: "/astrology-services/numerology/mobile/analysis-report",
  numerologyPdf: "/api/numerology-pdf",
  dashaCalculation: "/astrology-services/home-page/numerology/dasha-calculation",
  pratyantarDasha: "/astrology-services/home-page/numerology/pratyantar-dasha",
  personalityDestinyDetails: "/astrology-services/home-page/personality-destiny-details",
  numberRelationships: "/astrology-services/home-page/number-relationships",
  sectorWiseEffects: "/astrology-services/home-page/get-sector-wise-effects",
  loShuRepetitionEffects: "/astrology-services/home-page/get-loshu-repetition-effects",
  personalYear: "/astrology-services/home-page/personal-year",
  personalYearMatrix: "/astrology-services/home-page/personal-year-matrix",
  dailyHoroscope: "/astrology-services/third-party/daily-horoscope",
  weeklyHoroscope: "/astrology-services/third-party/weekly-horoscope",
  monthlyHoroscope: "/astrology-services/third-party/monthly-horoscope",
  yearlyHoroscope: "/astrology-services/third-party/yearly-horoscope",
  geolocation: "/astrology-services/home-page/get-geolocation",
  kundaliVerify: `${webUrl}/api/astro-proxy/astrology-services/kundali/v1/verify`,
  kundaliBasic: "/astrology-services/kundali/v1/basic",
  kundaliYogas: "/astrology-services/kundali/v1/yogas",
  kundaliDosha: "/astrology-services/kundali/v1/dosha",
  kundaliBhinnashtakvarga: "/astrology-services/kundali/v1/bhinnashtakvarga",
  kundaliHoroscopeCharts: "/astrology-services/kundali/v1/horoscope-charts",
  kundaliKp: "/astrology-services/kundali/v1/kp",
  kundaliDasha: "/astrology-services/kundali/v1/dasha",
  kundaliJaimini: `${webUrl}/api/astro-proxy/astrology-services/kundali/v1/jaimini`,
  kundaliPdf: "/astrology-services/kundali/v1/pdf",
  paymentInitiate: "/transactions/payment/v1/initiate",
  myTransactions: "/transactions/payment/v1/my-transactions",
  myEntitlements: "/transactions/subscription/v1/my-entitlements",
  paymentAcknowledge: "/transactions/payment/v1/payment-acknowledge",
  matchMakingPdf: "/astrology-services/third-party/match-making-pdf",
  matchMakingOthers: "/astrology-services/match-making/v1/others",
  matchMakingHoroscopeCharts: "/astrology-services/match-making/v1/horoscope-charts",
  basicAstroDetails: "/astrology-services/third-party/basic-astro-details"
} as const;
