import { create } from "zustand";

import { refreshSession } from "@/services/apiClient";
import { updateOnlineStatus } from "@/services/astrologer.service";
import { getUserPublicId } from "@/utils/user";
import { ASTROLOGER_ROLE, loadSessionProfile, login as loginRequest, logout as logoutRequest } from "@/services/auth.service";
import { clearSecureTokens, getAccessToken, getStoredClaims, setStoredClaims } from "@/services/storage";
import { ClientProfile, Astrologer, TokenClaims } from "@/types/api";
import { decodeAccessToken, normalizeRoles } from "@/utils/jwt";

type AuthUser = ClientProfile | Astrologer | null;

type AuthState = {
  isLoggedIn: boolean;
  isAuthLoaded: boolean;
  accessToken: string | null;
  user: AuthUser;
  roles: string[];
  statusPending: boolean;
  setOnline: (status: boolean) => Promise<void>;
  signIn: (username: string, password: string, channel?: "email" | "mobileNo", otp?: string) => Promise<void>;
  acceptSignupSession: (accessToken: string, claims: TokenClaims | null, signupProfile?: ClientProfile) => Promise<void>;
  restoreSession: () => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: AuthUser) => void;
};

function rolesFromClaims(claims: TokenClaims | null) {
  return [...new Set([...normalizeRoles(claims?.roles), ...normalizeRoles(claims?.authorities)])];
}

function profileFromClaims(claims: TokenClaims | null, username = ""): ClientProfile {
  const identity = claims?.name || claims?.username || claims?.sub || username;
  const [firstName, ...lastParts] = identity.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: claims?.firstName || firstName || "",
    lastName: claims?.lastName || lastParts.join(" "),
    email: claims?.email || (identity.includes("@") ? identity : ""),
    mobileNo: claims?.mobileNo || claims?.phone || (/^\d{10,}$/.test(identity) ? identity : "")
  };
}

export function selectOnline(state: AuthState) {
  const profile = state.user as Astrologer | null;
  return profile?.online ?? profile?.isOnline;
}

let signingOut = false;
let pendingStatus: Promise<void> | undefined;

export const useAuthStore = create<AuthState>((set, get) => ({
  statusPending: false,
  async setOnline(status) {
    const { roles, user, accessToken } = get();
    if (!roles.includes(ASTROLOGER_ROLE) || signingOut) return;
    const id = user?.publicId || getUserPublicId(user, accessToken);
    // Serialize transitions so a slow background request cannot overwrite a resume.
    const send = async () => {
      if (signingOut || get().accessToken !== accessToken) return;
      await updateOnlineStatus(id, status);
      if (get().accessToken === accessToken) {
        set({ user: { ...get().user, online: status, isOnline: status } });
      }
    };
    const request = pendingStatus ? pendingStatus.then(send, send) : send();
    pendingStatus = request;
    set({ statusPending: true });
    try {
      await request;
    } finally {
      if (pendingStatus === request) {
        pendingStatus = undefined;
        set({ statusPending: false });
      }
    }
  },
  isLoggedIn: false,
  isAuthLoaded: false,
  accessToken: null,
  user: null,
  roles: [],
  async signIn(username, password, channel, otp) {
    const payload = channel === "mobileNo"
      ? { username, channel, otp }
      : { username, password, channel: "email" as const };
    const { accessToken, claims } = await loginRequest(payload);
    let user: AuthUser;
    try {
      const loaded = await loadSessionProfile(claims);
      user = hasProfileIdentity(loaded) ? loaded : profileFromClaims(claims, username);
    } catch {
      user = profileFromClaims(claims, username);
    }
    set({
      isLoggedIn: true,
      isAuthLoaded: true,
      accessToken,
      user,
      roles: rolesFromClaims(claims)
    });
  },
  async acceptSignupSession(accessToken, claims, signupProfile) {
    let user: AuthUser = profileFromClaims(claims);
    try {
      const loaded = await loadSessionProfile(claims);
      if (hasProfileIdentity(loaded)) user = { ...user, ...loaded };
    } catch {
      // Keep the identity returned during signup when profile loading is temporarily unavailable.
    }
    if (signupProfile) user = { ...user, ...signupProfile };
    set({ isLoggedIn: true, isAuthLoaded: true, accessToken, user, roles: rolesFromClaims(claims) });
  },
  async restoreSession() {
    try {
      let accessToken = await getAccessToken();
      const expiry = decodeAccessToken(accessToken)?.exp;
      if (accessToken && typeof expiry === "number" && expiry * 1000 <= Date.now()) {
        accessToken = await refreshSession(accessToken);
      }
      if (!accessToken) {
        set({ isLoggedIn: false, isAuthLoaded: true, accessToken: null, user: null, roles: [] });
        return;
      }

      const claims = decodeAccessToken(accessToken) || (await getStoredClaims<TokenClaims>());
      if (claims) await setStoredClaims(claims);
      let user: AuthUser = profileFromClaims(claims);
      try {
        const loaded = await loadSessionProfile(claims);
        if (hasProfileIdentity(loaded)) user = { ...user, ...loaded };
      } catch {
        // Keep the saved session and use token identity if profile loading is unavailable.
      }
      set({
        isLoggedIn: true,
        isAuthLoaded: true,
        accessToken,
        user,
        roles: rolesFromClaims(claims)
      });
    } catch {
      await clearSecureTokens();
      set({ isLoggedIn: false, isAuthLoaded: true, accessToken: null, user: null, roles: [] });
    }
  },
  async signOut() {
    signingOut = true;
    try {
      const { roles, user, accessToken } = get();
      if (roles.includes(ASTROLOGER_ROLE)) {
        await pendingStatus?.catch(() => undefined);
        set({ statusPending: true });
        const id = user?.publicId || getUserPublicId(user, accessToken);
        await updateOnlineStatus(id, false).catch(() => {
          console.warn("Could not set astrologer offline before logout");
        });
      }
      await logoutRequest();
    } finally {
      signingOut = false;
      set({ statusPending: false, isLoggedIn: false, isAuthLoaded: true, accessToken: null, user: null, roles: [] });
    }
  },
  setUser(user) {
    set({ user });
  }
}));

function hasProfileIdentity(user: AuthUser): user is Exclude<AuthUser, null> {
  if (!user) return false;
  const value = user as ClientProfile & Astrologer;
  return !!(value.publicId || value.firstName || value.fullName || value.displayName || value.email || value.mobileNo || value.phone);
}
