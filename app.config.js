const { build } = require("./eas.json");
const profile = process.env.EAS_BUILD_PROFILE || process.env.EXPO_PUBLIC_APP_ENV;
const defaults = build[profile || "development"]?.env || {};
const apiUrl = process.env.EXPO_PUBLIC_API_URL || defaults.EXPO_PUBLIC_API_URL;
const astroApiUrl = process.env.EXPO_PUBLIC_ASTRO_API_URL || apiUrl;
const transactionApiUrl = process.env.EXPO_PUBLIC_TRANSACTION_API_URL || apiUrl;
const webUrl = process.env.EXPO_PUBLIC_WEB_URL || defaults.EXPO_PUBLIC_WEB_URL;

module.exports = {
  expo: {
    name: "ApsraAstro",
    slug: "apsara-astro-mobile",
    scheme: "apsaraastro",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./src/assets/app-icon.png",
    userInterfaceStyle: "automatic",
    assetBundlePatterns: ["**/*"],
    plugins: [
      "expo-router",
      "expo-secure-store",
      "@react-native-community/datetimepicker",
      "expo-font",
      ["expo-audio", {
        microphonePermission: "Allow $(PRODUCT_NAME) to use your microphone for voice calls.",
        enableBackgroundPlayback: false
      }],
      "./plugins/withCleartextTraffic",
      "expo-image",
      "expo-sharing",
      "expo-splash-screen",
      "./plugins/withIosSceneLifecycle"
    ],
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.apsaraastro.mobile",
      infoPlist: {
        UIApplicationSceneManifest: {
          UIApplicationSupportsMultipleScenes: false,
          UISceneConfigurations: {
            UIWindowSceneSessionRoleApplication: [
              {
                UISceneConfigurationName: "Default Configuration",
                UISceneDelegateClassName: "EXExpoAppSceneDelegate"
              }
            ]
          }
        }
      }
    },
    android: {
      permissions: ["android.permission.INTERNET", "android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS"],
      package: "com.apsaraastro.mobile",
      adaptiveIcon: {
        foregroundImage: "./src/assets/app-icon.png",
        backgroundColor: "#fff7e8"
      }
    },
    extra: {
      router: {
        origin: false
      },
      apiUrl,
      astroApiUrl,
      transactionApiUrl,
      webUrl,
      apiProfile: profile,
      eas: {
        projectId: "82173d52-de95-4a59-b830-b36228361940"
      }
    },
    owner: "shivam_onecorp2"
  }
};
