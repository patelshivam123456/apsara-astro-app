import { Platform } from "react-native";
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";

import { API_BASE_URL, ASTRO_API_BASE_URL, ENDPOINTS, VOICE_INVITES_URL, VOICE_PROXY_URL } from "@/constants/api";
import {
  getAccessToken,
  getRefreshToken,
  setSecureToken,
  setStoredClaims
} from "@/services/storage";
import { decodeAccessToken, extractAccessToken } from "@/utils/jwt";

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let refreshPromise: Promise<string | null> | null = null;

const publicAstrologyPaths = new Set([
  ENDPOINTS.astrologers,
  ENDPOINTS.dailyHoroscope,
  ENDPOINTS.weeklyHoroscope,
  ENDPOINTS.monthlyHoroscope,
  ENDPOINTS.yearlyHoroscope,
  ENDPOINTS.geolocation,
  ENDPOINTS.kundaliVerify,
  ENDPOINTS.kundaliBasic,
  ENDPOINTS.kundaliYogas,
  ENDPOINTS.kundaliDosha,
  ENDPOINTS.kundaliBhinnashtakvarga,
  ENDPOINTS.kundaliHoroscopeCharts,
  ENDPOINTS.kundaliKp,
  ENDPOINTS.kundaliDasha,
  ENDPOINTS.kundaliJaimini
].map((endpoint) => new URL(endpoint, ASTRO_API_BASE_URL).pathname));

function isPublicAstrologyRequest(config: InternalAxiosRequestConfig) {
  return publicAstrologyPaths.has(new URL(config.url || "", config.baseURL || ASTRO_API_BASE_URL).pathname);
}

const registrationPaths = new Set<string>([
  ENDPOINTS.signUp,
  ENDPOINTS.createUser,
  ENDPOINTS.astrologerRegistration,
  ENDPOINTS.astrologerRegistrationOtpProcess
]);

const unauthenticatedAuthPaths = new Set([
  ENDPOINTS.login,
  ...registrationPaths,
  ENDPOINTS.forgotPassword,
  ENDPOINTS.resetPassword,
  ENDPOINTS.refreshToken,
  "/authorization/auth/generate-otp"
]);

function canRefresh(config: RetriableConfig) {
  return !config._retry && !isPublicAstrologyRequest(config)
    && !unauthenticatedAuthPaths.has(config.url || "");
}

const sessionCookiePaths = new Set<string>([
  ENDPOINTS.login,
  ENDPOINTS.createUser,
  ENDPOINTS.refreshToken
]);

const profileProxyPaths = new Set<string>([
  ENDPOINTS.clientProfile,
  ENDPOINTS.updateClientProfile,
  ENDPOINTS.updateAstrologerProfile
]);

function isVoiceRequest(url?: string) {
  return url === VOICE_INVITES_URL || url?.startsWith(`${VOICE_PROXY_URL}/`);
}

function createClient(baseURL: string) {
  const client = axios.create({
    baseURL,
    timeout: 20000,
    headers: { Accept: "*/*" }
  });

  client.interceptors.request.use(async (config: RetriableConfig) => {
    const isLogin = config.url === ENDPOINTS.login;
    if (isLogin || registrationPaths.has(config.url || "") ||
        config.url === "/authorization/auth/generate-otp" || isPublicAstrologyRequest(config)) {
      if (isLogin || (Platform.OS !== "web" && config.url === ENDPOINTS.createUser)) {
        config.withCredentials = true;
      }
      config.headers.delete("Authorization");
      config.headers.delete("x-refresh-token");
      return config;
    }
    let [token, refreshToken] = await Promise.all([getAccessToken(), getRefreshToken()]);
    const expiry = decodeAccessToken(token)?.exp;
    if (token && typeof expiry === "number" && expiry * 1000 <= Date.now() && canRefresh(config)) {
      config._retry = true;
      const nextToken = await refreshSession(token);
      if (nextToken) {
        token = nextToken;
        refreshToken = await getRefreshToken();
      }
    }
    if (!token && (config.url === ENDPOINTS.deleteClientAccount || config.url === ENDPOINTS.deleteAstrologerAccount)) {
      throw new Error("Please sign in again before deleting your account.");
    }
    if (config.url === ENDPOINTS.refreshToken) {
      config.headers.delete("Authorization");
    } else if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (refreshToken) {
      config.headers["x-refresh-token"] = refreshToken;
    }
    const usesSessionCookie = isVoiceRequest(config.url)
      || profileProxyPaths.has(config.url || "")
      || config.url === ENDPOINTS.refreshToken;
    if (usesSessionCookie || (Platform.OS !== "web" && sessionCookiePaths.has(config.url || ""))) {
      config.withCredentials = true;
      if (usesSessionCookie && Platform.OS !== "web" && refreshToken) {
        config.headers.set("Cookie", `refreshToken=${encodeURIComponent(refreshToken)}`);
      }
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => {
      const data = response.data;
      if (!sessionCookiePaths.has(response.config.url || "") || !data || typeof data !== "object") return data;

      // Native responses can return the refresh token only as an HTTP cookie.
      const setCookie = response.headers["set-cookie"];
      const cookieHeader = Array.isArray(setCookie) ? setCookie.join(", ") : setCookie;
      const token = typeof cookieHeader === "string"
        ? cookieHeader.match(/(?:^|,\s*)refreshToken=([^;,]+)/)?.[1]
        : undefined;
      return token ? { ...data, refreshToken: token } : data;
    },
    async (error: AxiosError) => {
      const originalRequest = error.config as RetriableConfig | undefined;
      const status = error.response?.status;

      if (isVoiceRequest(originalRequest?.url)) {
        console.log("[voice.request-error]", { status, code: error.code });
      } else if (!error.response) {
        console.log("[api.network-error]", {
          message: error.message,
          baseURL: originalRequest?.baseURL,
          url: originalRequest?.url,
          method: originalRequest?.method,
          timeout: originalRequest?.timeout
        });
      } else {
        console.log("[api.response-error]", {
          status,
          baseURL: originalRequest?.baseURL,
          url: originalRequest?.url,
          method: originalRequest?.method,
          ...(originalRequest?.url !== ENDPOINTS.refreshToken && { data: error.response.data })
        });
      }

      const authorization = originalRequest?.headers.get("Authorization");
      if (status !== 401 || !originalRequest || !canRefresh(originalRequest)
          || typeof authorization !== "string" || !authorization.startsWith("Bearer ")) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      const nextToken = await refreshSession(authorization.slice(7));

      if (!nextToken) {
        return Promise.reject(error);
      }

      originalRequest.headers.Authorization = `Bearer ${nextToken}`;
      return client(originalRequest);
    }
  );

  return client;
}

export async function refreshSession(previousToken: string) {
  const currentToken = await getAccessToken();
  if (currentToken !== previousToken) return currentToken;
  refreshPromise ??= refreshAccessToken(api, previousToken).finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function refreshAccessToken(client: AxiosInstance, previousToken: string) {
  try {
    const refreshToken = await getRefreshToken();
    const response = await client.get(ENDPOINTS.refreshToken, {
      headers: refreshToken ? { "x-refresh-token": refreshToken } : undefined
    });
    const accessToken = extractAccessToken(response);
    const nextRefreshToken =
      (response as { refreshToken?: string; data?: { refreshToken?: string } })?.refreshToken ||
      (response as { data?: { refreshToken?: string } })?.data?.refreshToken ||
      null;

    if (accessToken && await getAccessToken() === previousToken) {
      await setSecureToken(accessToken, nextRefreshToken || undefined);
      await setStoredClaims(decodeAccessToken(accessToken));
      return accessToken;
    }

    return null;
  } catch {
    return null;
  }
}

export const api = createClient(API_BASE_URL);
export const astroApi = createClient(ASTRO_API_BASE_URL);

export function getApiErrorMessage(error: unknown, fallback = "Something went wrong") {
  const axiosError = error as AxiosError<{ message?: string; errorDescription?: string }>;
  return (
    axiosError.response?.data?.errorDescription ||
    axiosError.response?.data?.message ||
    axiosError.message ||
    fallback
  );
}
