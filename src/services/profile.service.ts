import { ENDPOINTS } from "@/constants/api";
import { api } from "@/services/apiClient";
import { ApiResponse, ClientProfile } from "@/types/api";
import { stripAuthFields } from "@/utils/jwt";

export function unwrapProfile<T extends Record<string, unknown>>(value: unknown): T {
  let current = value as Record<string, unknown> | null;
  const profileKeys = ["client", "clientDto", "clientProfile", "clientDetails", "profile", "profileData", "userProfile", "userDetails", "astrologer", "user", "result", "data", "content"];
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    const nested = profileKeys.map((key) => current?.[key]).find((item) => item && typeof item === "object" && !Array.isArray(item));
    if (!nested) break;
    current = nested as Record<string, unknown>;
  }
  return (current || {}) as T;
}

export async function getClientProfile() {
  const response = await api.get<ApiResponse<ClientProfile>>(ENDPOINTS.clientProfile);
  const payload = response as unknown as ApiResponse<ClientProfile>;
  return stripAuthFields(unwrapProfile<ClientProfile>(payload.data ?? payload)) as ClientProfile;
}

export async function updateClientProfile(profile: ClientProfile) {
  return api.put<ApiResponse>(ENDPOINTS.updateClientProfile, {
    publicId: profile.publicId || "",
    firstName: profile.firstName || "",
    middleName: profile.middleName || "",
    lastName: profile.lastName || "",
    email: profile.email || "",
    mobileNo: profile.mobileNo || profile.phone || "",
    address: profile.address || "",
    city: profile.city || "",
    state: profile.state || "",
    pinCode: profile.pinCode || "",
    country: profile.country || "",
    gender: profile.gender || "",
    dateOfBirth: profile.dateOfBirth || "",
    timeOfBirth: profile.timeOfBirth || "",
    placeOfBirth: profile.placeOfBirth || "",
    countryOfBirth: profile.countryOfBirth || "",
    dateOfDeath: profile.dateOfDeath || "",
    timeOfDeath: profile.timeOfDeath || "",
    dateOfJoining: profile.dateOfJoining || "",
    timeOfJoining: profile.timeOfJoining || "",
    religion: profile.religion || "",
    caste: profile.caste || "",
    gotra: profile.gotra || "",
    motherTongue: profile.motherTongue || "",
    language: profile.language || "",
    fatherName: profile.fatherName || "",
    motherName: profile.motherName || "",
    spouseName: profile.spouseName || "",
    spouseRelationship: profile.spouseRelationship || "",
    childName: profile.childName || ""
  });
}

export async function deleteAccount(role: "client" | "astrologer", id: string) {
  if (!id.trim()) throw new Error("Missing account ID.");
  const astrologer = role === "astrologer";
  const result = await api.delete<ApiResponse, ApiResponse | boolean | undefined>(
    astrologer ? ENDPOINTS.deleteAstrologerAccount : ENDPOINTS.deleteClientAccount,
    { params: astrologer ? { astrologerId: id } : { clientId: id } }
  );
  if (result === false || (result && typeof result === "object" &&
      (result.success === false || result.errorDescription || result.data === false))) {
    throw new Error((result && (result.errorDescription || result.message)) || "Unable to delete account.");
  }
}
