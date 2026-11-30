import { Platform } from "react-native";
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";

import { API_BASE_URL, ASTRO_API_BASE_URL, ENDPOINTS, VOICE_INVITES_URL, VOICE_PROXY_URL } from "@/constants/api";
import {
  clearSecureTokens,
  getAccessToken,
  getRefreshToken,
  setSecureToken,
  setStoredClaims
} from "@/services/storage";
import { decodeAccessToken, extractAccessToken } from "@/utils/jwt";

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let refreshPromise: Promise<string | null> | null = null;

const publicAstrologyPaths = new Set([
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


function isVoiceRequest(url?: string) {
  return url === VOICE_INVITES_URL || url?.startsWith(`${VOICE_PROXY_URL}/`);
}

function createClient(baseURL: string) {
  const client = axios.create({
    baseURL,
    timeout: 20000,
    headers: { Accept: "*/*" }
  });

  client.interceptors.request.use(async (config) => {
    if (isPublicAstrologyRequest(config)) {
      config.headers.delete("Authorization");
      config.headers.delete("x-refresh-token");
      return config;
    }

    const [token, refreshToken] = await Promise.all([getAccessToken(), getRefreshToken()]);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (refreshToken) {
      config.headers["x-refresh-token"] = refreshToken;
    }
    if (isVoiceRequest(config.url)) {
      config.withCredentials = true;
      // The website proxy expects the signed-in session's refresh cookie on native.
      if (Platform.OS !== "web" && refreshToken) {
        config.headers.set("Cookie", `refreshToken=${encodeURIComponent(refreshToken)}`);
      }
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response.data,
    async (error: AxiosError) => {
      const originalRequest = error.config as RetriableConfig | undefined;
      const status = error.response?.status;
      const isRefreshRequest = originalRequest?.url?.includes(ENDPOINTS.refreshToken);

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
          data: error.response.data
        });
      }

      if (status !== 401 || !originalRequest || originalRequest._retry || isRefreshRequest || isPublicAstrologyRequest(originalRequest)) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      refreshPromise = refreshPromise || refreshAccessToken(client);
      const nextToken = await refreshPromise.finally(() => {
        refreshPromise = null;
      });

      if (!nextToken) {
        await clearSecureTokens();
        return Promise.reject(error);
      }

      originalRequest.headers.Authorization = `Bearer ${nextToken}`;
      return client(originalRequest);
    }
  );

  return client;
}

async function refreshAccessToken(client: AxiosInstance) {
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

    if (accessToken) {
      await setSecureToken(accessToken, nextRefreshToken || undefined);
      await setStoredClaims(decodeAccessToken(accessToken));
    }

    return accessToken;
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
