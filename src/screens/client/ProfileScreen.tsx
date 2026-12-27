import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Button, Snackbar, Switch, Text, TextInput, useTheme } from "react-native-paper";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AstrologerBottomNav } from "@/components/AstrologerNavigation";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { SubscriptionStatusCard } from "@/components/SubscriptionStatusCard";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useClientProfile, useUpdateClientProfile } from "@/hooks/useProfile";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/store/auth.store";
import { ClientProfile } from "@/types/api";
import { getUserPublicId } from "@/utils/user";

type FieldKey = keyof ClientProfile;

const editableKeys: FieldKey[] = [
  "firstName",
  "middleName",
  "lastName",
  "mobileNo",
  "gender",
  "dateOfBirth",
  "timeOfBirth",
  "placeOfBirth",
  "countryOfBirth",
  "address",
  "city",
  "state",
  "pinCode",
  "country",
  "religion",
  "caste",
  "gotra",
  "motherTongue",
  "language",
  "fatherName",
  "motherName",
  "spouseName",
  "spouseRelationship",
  "childName"
];

function asText(value: unknown) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function fullName(profile: ClientProfile) {
  return [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(" ") || "Apsra User";
}

function initialFromName(name: string) {
  return name.trim().charAt(0).toUpperCase() || "U";
}

function toDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value?: string) {
  if (!value) return new Date();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function ProfileScreen({ accountId }: { accountId: string }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const signOut = useAuthStore((state) => state.signOut);
  const authUser = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const profile = useClientProfile(accountId);
  const update = useUpdateClientProfile(accountId);
  const [draft, setDraft] = useState<ClientProfile | null>(null);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const startEditing = useRef(edit === "1");
  useEffect(() => {
    if (!startEditing.current || !profile.data) return;
    startEditing.current = false;
    const data = profile.data;
    setDraft({ ...data, mobileNo: data.mobileNo || data.phone || "" });
  }, [profile.data]);

  const editing = draft !== null;
  const data = draft ?? profile.data ?? {};
  const name = fullName(data);
  const userPublicId = getUserPublicId(authUser || data, accessToken);
  const completed = editableKeys.filter((key) => asText(data[key]).trim()).length + (data.email ? 1 : 0);
  const completion = Math.round((completed / (editableKeys.length + 1)) * 100);

  const setField = (key: FieldKey, value: string) => {
    setDraft((current) => current && { ...current, [key]: value });
  };

  const pageRefresh = usePageRefresh({ onRefresh: () => profile.refetch(), disabled: editing });
  const toggleEditing = () => {
    setShowDobPicker(false);
    setDraft(editing ? null : { ...data, mobileNo: data.mobileNo || data.phone || "" });
  };

  const handleLogout = async () => {
    await signOut();
    router.replace("/(auth)/login");
  };

  const submitUpdate = async () => {
    if (data.dateOfBirth && Number.isNaN(Date.parse(data.dateOfBirth))) {
      setError(t("Enter a valid date of birth."));
      return;
    }

    if (data.dateOfBirth && parseDate(data.dateOfBirth) > new Date()) {
      setError(t("Date of birth cannot be in the future."));
      return;
    }

    try {
      setError("");
      await update.mutateAsync(data);
      setShowDobPicker(false);
      setDraft(null);
      setMessage(t("Profile updated successfully."));
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update profile"));
    }
  };

  if (profile.isLoading) return <LoadingState label="Loading profile" />;
  if (profile.isError) {
    return (
      <SafeAreaView style={styles.root}>
        <ScrollView {...pageRefresh}>
          <ErrorState message="Unable to load profile" onRetry={() => profile.refetch()} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.page}>
        <LinearGradient colors={dark ? night.background : palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
        <SafeAreaView edges={["top"]} style={styles.fixedHeaderSafe}>
          <View style={styles.header}>
            <Button mode="text" textColor={dark ? night.green : palette.green} icon="arrow-left" compact onPress={() => router.replace("/astrologer")}>
              {t("Back")}
            </Button>
            <Text style={styles.headerTitle}>{t("Profile & Settings")}</Text>
            <View style={styles.headerActions}>
              <LanguageSelector />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(editing ? "Cancel" : "Edit Profile")}
                onPress={toggleEditing}
                style={[styles.roundAction, editing && styles.roundActionActive]}
              >
                <MaterialCommunityIcons name={editing ? "close" : "pencil"} size={18} color={dark ? night.ink : colors.ink} />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>

        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView {...pageRefresh}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: editing ? 132 + insets.bottom : 96 + insets.bottom }]}
            showsVerticalScrollIndicator={false}
          >

            <View style={styles.profileCard}>
              <View style={styles.avatarRow}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{initialFromName(name)}</Text></View>
                <View style={styles.profileCopy}>
                  <Text style={styles.profileName}>{name}</Text>
                  {data.email ? <Text style={styles.profileHint}>{data.email}</Text> : null}
                </View>
              </View>
              <View style={styles.actionRow}>
                <Button mode="outlined" icon="lock-reset" compact onPress={() => router.push("/change-password")} style={styles.passwordButton} labelStyle={styles.passwordButtonText}>
                  {t("Change Password")}
                </Button>
                <View style={styles.progressCard}>
                  <Text style={styles.progressPercent}>{completion}%</Text>
                  <Text style={styles.progressLabel}>{t("Complete")}</Text>
                </View>
              </View>
              {userPublicId ? <SubscriptionStatusCard userPublicId={userPublicId} compact /> : null}
            </View>

            <Section title="Personal Details" subtitle="Primary identity and contact information for your account.">
              <ProfileInput label="First Name" value={data.firstName || ""} editable={editing} onChangeText={(value) => setField("firstName", value)} />
              <ProfileInput label="Middle Name" value={data.middleName || ""} editable={editing} onChangeText={(value) => setField("middleName", value)} />
              <ProfileInput label="Last Name" value={data.lastName || ""} editable={editing} onChangeText={(value) => setField("lastName", value)} />
              <ProfileInput label="Email" value={data.email || ""} editable={false} />
              <ProfileInput label="Mobile" value={data.mobileNo ?? data.phone ?? ""} editable={editing} onChangeText={(value) => setField("mobileNo", value)} />
              <ProfileInput label="Gender" value={data.gender || ""} editable={editing} translateValue onChangeText={(value) => setField("gender", value)} />
            </Section>

            <Section title="Birth Profile" subtitle="Astrology-ready details used for more accurate guidance.">
              {Platform.OS === "web" || !editing ? (
                <ProfileInput label="Date of Birth" value={data.dateOfBirth || ""} editable={editing} onChangeText={(value) => setField("dateOfBirth", value)} />
              ) : (
                <DateField label="Date of Birth" value={data.dateOfBirth || ""} editable={editing} onPress={() => setShowDobPicker(true)} />
              )}
              <ProfileInput label="Time of Birth" value={data.timeOfBirth || ""} editable={editing} onChangeText={(value) => setField("timeOfBirth", value)} />
              <ProfileInput label="Place of Birth" value={data.placeOfBirth || ""} editable={editing} onChangeText={(value) => setField("placeOfBirth", value)} />
              <ProfileInput label="Country of Birth" value={data.countryOfBirth || ""} editable={editing} translateValue onChangeText={(value) => setField("countryOfBirth", value)} />
            </Section>

            <Section title="Location Details" subtitle="Current address and regional profile information.">
              <ProfileInput label="Address" value={data.address || ""} editable={editing} multiline onChangeText={(value) => setField("address", value)} />
              <ProfileInput label="City" value={data.city || ""} editable={editing} onChangeText={(value) => setField("city", value)} />
              <ProfileInput label="State" value={data.state || ""} editable={editing} onChangeText={(value) => setField("state", value)} />
              <ProfileInput label="Pin Code" value={data.pinCode || ""} editable={editing} onChangeText={(value) => setField("pinCode", value)} />
              <ProfileInput label="Country" value={data.country || ""} editable={editing} translateValue onChangeText={(value) => setField("country", value)} />
            </Section>

            <Section title="Family And Culture" subtitle="Personal context that helps tailor recommendations.">
              <ProfileInput label="Religion" value={data.religion || ""} editable={editing} translateValue onChangeText={(value) => setField("religion", value)} />
              <ProfileInput label="Caste" value={data.caste || ""} editable={editing} onChangeText={(value) => setField("caste", value)} />
              <ProfileInput label="Gotra" value={data.gotra || ""} editable={editing} onChangeText={(value) => setField("gotra", value)} />
              <ProfileInput label="Mother Tongue" value={data.motherTongue || ""} editable={editing} translateValue onChangeText={(value) => setField("motherTongue", value)} />
              <ProfileInput label="Language" value={data.language || ""} editable={editing} translateValue onChangeText={(value) => setField("language", value)} />
              <ProfileInput label="Father Name" value={data.fatherName || ""} editable={editing} onChangeText={(value) => setField("fatherName", value)} />
              <ProfileInput label="Mother Name" value={data.motherName || ""} editable={editing} onChangeText={(value) => setField("motherName", value)} />
              <ProfileInput label="Spouse Name" value={data.spouseName || ""} editable={editing} onChangeText={(value) => setField("spouseName", value)} />
              <ProfileInput label="Spouse Relationship" value={data.spouseRelationship || ""} editable={editing} onChangeText={(value) => setField("spouseRelationship", value)} />
              <ProfileInput label="Child Name" value={data.childName || ""} editable={editing} onChangeText={(value) => setField("childName", value)} />
            </Section>

            {data.dateOfJoining || data.dateOfDeath || data.timeOfDeath ? (
              <Section title="Additional Details" subtitle="">
                {data.dateOfJoining ? <ProfileInput label="Date of Joining" value={data.dateOfJoining} editable={false} /> : null}
                {data.dateOfDeath ? <ProfileInput label="Date of Death" value={data.dateOfDeath} editable={false} /> : null}
                {data.timeOfDeath ? <ProfileInput label="Time of Death" value={data.timeOfDeath} editable={false} /> : null}
              </Section>
            ) : null}

            <Section title="Preferences" subtitle="Control how Apsra Astro keeps you updated.">
              <PreferenceRow label="Push Notifications" value />
              <PreferenceRow label="Email Updates" value={false} />
            </Section>

            <View style={styles.accountActions}>
              <Text style={styles.sectionTitle}>{t("Account Actions")}</Text>
              <Text style={styles.dangerText}>{t("Logout clears your session on this device.")}</Text>
              <Button mode="outlined" icon="logout" onPress={handleLogout} style={styles.logoutButton} labelStyle={styles.logoutButtonText}>
                {t("Logout")}
              </Button>
            </View>

            {showDobPicker ? (
              <DateTimePicker
                value={parseDate(data.dateOfBirth)}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                maximumDate={new Date()}
                onChange={(_, selectedDate) => {
                  if (Platform.OS !== "ios") setShowDobPicker(false);
                  if (selectedDate) setField("dateOfBirth", toDateInput(selectedDate));
                }}
              />
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>

        {editing ? (
          <View style={[styles.updateBar, { bottom: 64 + insets.bottom }]}>
            <Text style={styles.updateHint}>{t("Edit profile details and save your changes.")}</Text>
            <Button
              mode="contained"
              icon="content-save"
              loading={update.isPending}
              disabled={update.isPending}
              onPress={submitUpdate}
              style={styles.updateButton}
              labelStyle={styles.updateButtonText}
            >
              {t("Update Profile")}
            </Button>
          </View>
        ) : null}

        <AstrologerBottomNav active="profile" respectSafeArea homeDesign />
        <Snackbar visible={!!message} onDismiss={() => setMessage("")} duration={3000}>{message}</Snackbar>
        <Snackbar visible={!!error} onDismiss={() => setError("")} duration={4500} style={styles.errorSnack}>{error}</Snackbar>
      </View>
    </View>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t(title)}</Text>
      {subtitle ? <Text style={styles.sectionSub}>{t(subtitle)}</Text> : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function ProfileInput({
  label,
  value,
  editable,
  multiline,
  translateValue,
  onChangeText
}: {
  label: string;
  value: string;
  editable: boolean;
  multiline?: boolean;
  translateValue?: boolean;
  onChangeText?: (value: string) => void;
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const displayValue = editable ? value : value ? (translateValue ? t(value) : value) : "-";
  if (!editable) {
    return (
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>{t(label)}</Text>
        <Text selectable style={styles.detailValue}>{displayValue}</Text>
      </View>
    );
  }
  return (
    <TextInput
      label={t(label)}
      value={displayValue}
      editable={editable}
      disabled={!editable}
      onChangeText={onChangeText}
      mode="outlined"
      dense
      multiline={multiline}
      style={[styles.input, multiline && styles.multilineInput]}
      outlineStyle={styles.inputOutline}
      contentStyle={styles.inputContent}
      theme={{ colors: { background: dark ? night.surface : "#fffdf8", primary: dark ? night.green : palette.green, outline: dark ? night.border : palette.cardBorder } }}
    />
  );
}

function DateField({ label, value, editable, onPress }: { label: string; value: string; editable: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable disabled={!editable} onPress={onPress}>
      <TextInput
        label={t(label)}
        value={value || "-"}
        editable={false}
        disabled={!editable}
        mode="outlined"
        dense
        right={editable ? <TextInput.Icon icon="calendar" onPress={onPress} /> : undefined}
        style={styles.input}
        outlineStyle={styles.inputOutline}
        contentStyle={styles.inputContent}
        theme={{ colors: { background: dark ? night.surface : "#fffdf8", primary: dark ? night.green : palette.green, outline: dark ? night.border : palette.cardBorder } }}
      />
    </Pressable>
  );
}

function PreferenceRow({ label, value }: { label: string; value: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.preferenceRow}>
      <Text style={styles.preferenceLabel}>{t(label)}</Text>
      <Switch value={value} disabled />
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[1] },
  page: { flex: 1, alignSelf: "center", width: "100%", maxWidth: 430 },
  fill: { flex: 1 },
  detailRow: { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dark ? night.border : "#E7DDB9", gap: 2 },
  detailLabel: { color: dark ? night.muted : palette.muted, fontSize: 12 },
  detailValue: { color: dark ? night.ink : palette.ink, fontSize: 15, lineHeight: 21, fontWeight: "500" },
  fixedHeaderSafe: { zIndex: 40 },
  header: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, gap: spacing.sm },
  headerTitle: { flex: 1, minWidth: 0, color: dark ? night.ink : palette.ink, fontSize: 16, lineHeight: 20, fontWeight: "700", textAlign: "center" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, zIndex: 45 },
  roundAction: { width: 40, height: 40, borderRadius: 20, backgroundColor: dark ? night.raised : "#F1D886", alignItems: "center", justifyContent: "center" },
  roundActionActive: { backgroundColor: dark ? night.raised : "#f7e2b6" },
  scrollContent: { padding: spacing.lg, gap: 14 },
  profileCard: { borderRadius: 20, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, backgroundColor: dark ? night.raised : palette.card, overflow: "hidden" },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: dark ? night.raised : "#F1D886", alignItems: "center", justifyContent: "center" },
  avatarText: { color: dark ? night.gold : "#621D16", fontSize: 20, lineHeight: 24, fontWeight: "700" },
  profileCopy: { flex: 1, minWidth: 0 },
  profileName: { color: dark ? night.ink : palette.ink, fontSize: 22, lineHeight: 28, fontWeight: "700" },
  profileHint: { color: dark ? night.muted : palette.muted, marginTop: 4, fontSize: 12, lineHeight: 17 },
  actionRow: { flexDirection: "row",justifyContent: "space-between", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  passwordButton: { borderRadius: 18, borderColor: dark ? night.border : "#e3c472" },
  passwordButtonText: { color: dark ? night.green : palette.green, fontSize: 12, fontWeight: "700" },
  progressCard: { alignItems: "center", backgroundColor: dark ? night.surface : "#fff6d8", borderTopWidth: 1, borderTopColor: dark ? night.border : colors.border, padding: spacing.lg, gap: spacing.xs, borderRadius:100 },
  progressPercent: { color: dark ? night.ink : palette.ink, fontSize: 18, lineHeight: 24, fontWeight: "700" },
  progressLabel: { color: dark ? night.muted : palette.muted, fontSize: 8, lineHeight: 12, fontWeight: "700", textTransform: "uppercase" },
  section: { borderRadius: 18, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, backgroundColor: dark ? night.raised : palette.card, padding: spacing.md },
  sectionTitle: { color: dark ? night.ink : palette.ink, fontSize: 16, lineHeight: 20, fontWeight: "700" },
  sectionSub: { color: dark ? night.muted : palette.muted, marginTop: 3, fontSize: 12, lineHeight: 16 },
  sectionBody: { marginTop: spacing.md, gap: spacing.sm },
  input: { backgroundColor: dark ? night.surface : "#fffdf8", minHeight: 50 },
  multilineInput: { minHeight: 92 },
  inputOutline: { borderRadius: 10, borderColor: dark ? night.border : "#F1D886" },
  inputContent: { color: dark ? night.ink : palette.ink, fontSize: 13, lineHeight: 18 },
  preferenceRow: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 10, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.surface : "#fffdf8", paddingHorizontal: spacing.md },
  preferenceLabel: { color: dark ? night.ink : palette.ink, fontSize: 13, lineHeight: 18, fontWeight: "800" },
  accountActions: { borderRadius: 12, borderWidth: 1, borderColor: dark ? night.border : "#f4bdc0", backgroundColor: dark ? night.surface : "#fff1f2", padding: spacing.md, gap: spacing.sm },
  dangerText: { color: dark ? night.danger : colors.danger, fontSize: 12, lineHeight: 17 },
  logoutButton: { borderRadius: 18, borderColor: dark ? night.border : colors.danger },
  logoutButtonText: { color: dark ? night.danger : colors.danger, fontWeight: "700" },
  updateBar: { position: "absolute", left: 0, right: 0, borderTopWidth: 1, borderTopColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : "#fffaf0", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, zIndex: 30 },
  updateHint: { color: dark ? night.muted : palette.muted, fontSize: 12, lineHeight: 16 },
  updateButton: { borderRadius: 8, backgroundColor: palette.green },
  updateButtonText: { color: "#fff", fontWeight: "700" },
  errorSnack: { backgroundColor: colors.danger }
}));
