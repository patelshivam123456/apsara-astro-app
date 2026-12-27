import { useCallback } from "react";
import { useTranslation } from "./LanguageContext";
import { policyHindi } from "./policyHindi";

const drawerHindi: Record<string, string> = {
  ...policyHindi,
  "Display language": "ऐप की भाषा",
  "Theme": "थीम",
  "Light": "लाइट",
  "Dark": "डार्क",
  "System": "सिस्टम",
  "Help & FAQ": "सहायता और सामान्य प्रश्न",
  "How do I edit my profile?": "मैं अपनी प्रोफ़ाइल कैसे बदलूँ?",
  "Sign in and tap Edit Profile at the top of Settings. Update your details and save your changes.": "लॉगिन करें और सेटिंग्स में ऊपर प्रोफ़ाइल बदलें पर टैप करें। अपनी जानकारी बदलें और सहेजें।",
  "How do I change my password?": "मैं अपना पासवर्ड कैसे बदलूँ?",
  "Sign in and choose Change password under Account settings.": "लॉगिन करें और खाता सेटिंग्स में पासवर्ड बदलें चुनें।",
  "How does the system theme work?": "सिस्टम थीम कैसे काम करती है?",
  "System follows the light or dark appearance selected on your device.": "सिस्टम आपके डिवाइस की लाइट या डार्क थीम अपनाता है।",
  "Sign in to manage your account": "खाता प्रबंधित करने के लिए लॉगिन करें",
  "Account Settings": "खाता सेटिंग्स",
  "Version": "संस्करण",
  "All rights reserved.": "सर्वाधिकार सुरक्षित।",
  "Explore": "खोजें",
  "Support & Settings": "सहायता और सेटिंग्स",
  "Appointments": "अपॉइंटमेंट",
  "Call History": "कॉल का इतिहास",
  "Subscription": "सदस्यता",
  "Wallet": "वॉलेट",
  "Palmist Consultation": "हस्तरेखा परामर्श",
  "Graphologist Consultation": "हस्तलेखन परामर्श",
  "Remedies": "उपाय",
  "Online": "ऑनलाइन",
  "Offline": "ऑफ़लाइन",
  "Availability": "उपलब्धता",
  "Could not update availability. Please try again.": "उपलब्धता अपडेट नहीं हो सकी। फिर कोशिश करें।",
  "Close menu": "मेन्यू बंद करें",
  "Edit Profile": "प्रोफ़ाइल बदलें",
  "Login": "लॉगिन",
  "Back": "वापस",
  "My account": "मेरा खाता",
  "Client": "ग्राहक",
  "Account": "खाता",
  "Astrologer": "ज्योतिषी",
  "About & legal": "परिचय और कानूनी जानकारी",
  "Contact us": "हमसे संपर्क करें",
  "We are available 24x7 on chat support": "हम चैट पर सहायता के लिए चौबीसों घंटे उपलब्ध हैं।",
  "Email": "ईमेल",
  "Unable to open your email app": "आपका ईमेल ऐप नहीं खुल सका",
  "Account security": "खाते की सुरक्षा",
  "Change password": "पासवर्ड बदलें",
  "Delete account": "खाता हटाएँ",
  "Delete account?": "क्या आप खाता हटाना चाहते हैं?",
  "You will lose access to this account and be signed out. This action cannot be undone.": "आप इस खाते का उपयोग नहीं कर पाएँगे और लॉगआउट हो जाएँगे। इसे वापस नहीं लिया जा सकता।",
  "We couldn't verify your account. Please sign in again.": "हम आपके खाते की पुष्टि नहीं कर सके। कृपया फिर से लॉगिन करें।",
  "Yes, delete account": "हाँ, खाता हटाएँ",
  "Cancel": "रद्द करें",
  "Account deleted": "खाता हटा दिया गया",
  "Unable to delete account. Please try again.": "खाता नहीं हट सका। कृपया फिर कोशिश करें।",
  "Unable to clear saved credentials. Please clear the app data on this device.": "सहेजी गई लॉगिन जानकारी नहीं हट सकी। कृपया इस डिवाइस पर ऐप का डेटा साफ़ करें।"
};

export function useDrawerTranslation() {
  const { language, t } = useTranslation();
  const translate = useCallback(
    (text: string) => language === "hi" ? drawerHindi[text] ?? t(text) : t(text),
    [language, t]
  );
  return { t: translate };
}
