import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { DirectChatButton } from "@/components/DirectChatButton";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useLocalSearchParams, router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Avatar, Button, Chip, Text, useTheme } from "react-native-paper";
import { useQuery } from "@tanstack/react-query";

import { AstrologerBottomNav } from "@/components/AstrologerNavigation";
import { VoiceBookingButton } from "@/components/VoiceBookingButton";
import { useVoiceAppointments, useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { LanguageSelector } from "@/components/LanguageSelector";
import { EmptyState, LoadingState } from "@/components/StateViews";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getAstrologerById } from "@/services/astrologer.service";
import { Astrologer } from "@/types/api";
import { getAstrologerProfileImage } from "@/utils/astrologerProfileImage";

type DetailRow = {
  label: string;
  value?: string | number | null;
};

function splitValues(value?: string | string[]) {
  if (Array.isArray(value)) return value.map((item) => item.trim()).filter(Boolean);
  return (value || "").split(",").map((item) => item.trim()).filter(Boolean);
}

function getName(astro: Astrologer, fallback: string) {
  return astro.displayName || astro.fullName || [astro.firstName, astro.middleName, astro.lastName].filter(Boolean).join(" ") || fallback;
}

function compactRows(rows: DetailRow[]) {
  return rows.filter((row) => row.value !== undefined && row.value !== null && String(row.value).trim());
}

export function AstrologerDetailScreen() {
  const styles = useStyles();
  const pageRefresh = usePageRefresh({ queries: ["astrologer", "voice-appointments"] });
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { personId, isAstrologer } = useVoiceIdentity();
  const { data: appointments } = useVoiceAppointments(isAstrologer ? "" : personId);
  const { publicId = "" } = useLocalSearchParams<{ publicId?: string }>();
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: ["astrologer", publicId],
    queryFn: () => getAstrologerById(publicId),
    enabled: focused && !!publicId,
    staleTime: 0,
    refetchInterval: 30_000
  });

  if (query.isLoading) return <LoadingState label="Loading profile" />;
  if (!query.data) {
    return (
      <SafeAreaView style={styles.root}>
        <ScrollView {...pageRefresh}>
          <EmptyState title="Astrologer not found" />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const astro = query.data;
  const online = (astro.online ?? astro.isOnline) === true;
  const name = getName(astro, t("Apsara Expert"));
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const profileImage = getAstrologerProfileImage(astro);
  const languages = splitValues(astro.language || astro.languagesKnown);
  const expertise = splitValues(astro.expertise);
  const modes = splitValues(astro.consultationModes);
  const bio = astro.bio?.trim() || astro.aboutYourself?.trim();
  const profileRows = compactRows([
    { label: "Full Name", value: name },
    { label: "Specialization", value: astro.specialization },
    { label: "Expertise", value: expertise.join(", ") },
    { label: "Experience", value: `${astro.yearsOfExperience || 5}+ ${t("years")}` },
    { label: "Profile Status", value: astro.profileStatus },
    { label: "Profile Completion", value: astro.profileCompletionPercentage ? `${astro.profileCompletionPercentage}%` : undefined }
  ]);
  const backgroundRows = compactRows([
    { label: "Gender", value: astro.gender },
    { label: "Date of Birth", value: astro.dateOfBirth },
    { label: "Religion", value: astro.religion },
    { label: "Mother Tongue", value: astro.motherTongue },
    { label: "Caste", value: astro.caste },
    { label: "Gotra", value: astro.gotra },
    { label: "Education", value: astro.educationalQualification },
    { label: "Joining Date", value: astro.dateOfJoining },
    { label: "Joining Time", value: astro.timeOfJoining }
  ]);
  const documentRows = compactRows([
    { label: "Aadhaar Document", value: astro.aadhaarFileUuid ? "Uploaded" : undefined },
    { label: "Education Document", value: astro.educationalQualificationFileUuid ? "Uploaded" : undefined },
    { label: "Experience Document", value: astro.experienceFileUuid ? "Uploaded" : undefined },
    { label: "Clients", value: astro.clients?.length ? `${astro.clients.length}` : undefined }
  ]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top"]} style={styles.headerSafe}>
        <View style={styles.fixedHeader}>
          <Button mode="text" icon="arrow-left" compact labelStyle={styles.actionLabel} onPress={() => router.back()}>{t("Back")}</Button>
          <Text style={styles.headerTitle} numberOfLines={1}>{t("Astrologer")}</Text>
          <View style={styles.headerActions}>
            <LanguageSelector />
          </View>
        </View>
      </SafeAreaView>
      <ScrollView {...pageRefresh}
        style={styles.scroller}
        contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View>
              {profileImage ? (
                <Avatar.Image source={{ uri: profileImage }} size={76} style={styles.avatarImage} />
              ) : (
                <Avatar.Text label={initials || "AA"} size={76} style={styles.avatar} labelStyle={styles.avatarLabel} />
              )}
              <View style={[styles.statusDot, { backgroundColor: online ? colors.success : "#9a9a9a" }]} />
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.muted}>{astro.yearsOfExperience || 5}+ {t("years")}</Text>
            </View>
          </View>
          <View style={styles.heroChips}>
            <Chip compact style={styles.priceChip} textStyle={styles.priceText}>₹{astro.pricePerMinute || 25}/min</Chip>
            <Chip compact icon={online ? "check-circle" : "clock-outline"} style={[styles.onlineChip, !online && styles.offlineChip]}
              textStyle={online ? styles.onlineText : styles.priceText}>
              {t(online ? "Online" : "Offline")}
            </Chip>
          </View>
          {!!bio && <Text style={styles.bio}>{bio}</Text>}
          <View style={styles.actions}>
            <DirectChatButton astrologerId={astro.publicId} name={name} style={styles.actionButton}
              contentStyle={styles.actionContent} labelStyle={styles.actionLabel} />
            <VoiceBookingButton astrologerId={astro.publicId} name={name} image={profileImage}
              style={styles.actionButton} contentStyle={styles.actionContent} labelStyle={styles.actionLabel}
              appointment={appointments?.find((item) => item.astrologerPublicUuid === astro.publicId)} />
          </View>
        </View>
        <PillSection title="Languages" fallback="Hindi, English" values={languages} />
        <PillSection title="Expertise" fallback="Astrology" values={expertise.length ? expertise : splitValues(astro.specialization)} />
        <PillSection title="Consultation Modes" fallback="Chat, Call" values={modes} />
        <DetailSection title="Profile Details" icon="account-star" rows={profileRows} />
        <DetailSection title="Background" icon="school" rows={backgroundRows} />
        <DetailSection title="Documents" icon="file-check" rows={documentRows} />
      </ScrollView>
      <AstrologerBottomNav active="home" respectSafeArea />
    </View>
  );
}

function PillSection({ fallback, title, values }: { fallback: string; title: string; values: string[] }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const items = values.length ? values : splitValues(fallback);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t(title)}</Text>
      <View style={styles.chips}>
        {items.map((item) => (
          <View key={`${title}-${item}`} style={styles.detailChip}>
            <Text style={styles.detailChipText}>{t(item)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DetailSection({ icon, rows, title }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; rows: DetailRow[]; title: string }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  if (!rows.length) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name={icon} size={18} color={dark ? night.gold : colors.amber} />
        <Text style={styles.sectionTitle}>{t(title)}</Text>
      </View>
      <View style={styles.detailRows}>
        {rows.map((row) => (
          <View key={`${title}-${row.label}`} style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t(row.label)}</Text>
            <Text style={styles.detailValue}>{String(row.value)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : colors.cream },
  scroller: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  headerSafe: { backgroundColor: dark ? night.background[0] : colors.cream, borderBottomWidth: 1, borderBottomColor: dark ? night.border : "#f0dfae", zIndex: 40 },
  fixedHeader: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, gap: spacing.sm, backgroundColor: dark ? night.background[0] : colors.cream },
  headerTitle: { flex: 1, minWidth: 0, color: dark ? night.blue : colors.blue, fontSize: 16, lineHeight: 20, fontWeight: "400", textAlign: "center" },
  headerActions: { width: 72, flexDirection: "row", justifyContent: "flex-end", zIndex: 45 },
  hero: {
    borderWidth: 1,
    borderColor: dark ? night.border : colors.border,
    backgroundColor: dark ? night.surface : "#fffdf8",
    borderRadius: 20,
    padding: spacing.lg,
    gap: spacing.md
  },
  heroTop: { flexDirection: "row", gap: spacing.lg, alignItems: "center" },
  heroInfo: { flex: 1, minWidth: 0, gap: spacing.sm, justifyContent: "center" },
  avatar: { backgroundColor: colors.ink },
  avatarImage: { backgroundColor: dark ? night.surface : colors.surface },
  avatarLabel: { color: colors.lime, fontSize: 28, fontWeight: "400" },
  statusDot: {
    position: "absolute",
    right: 3,
    bottom: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: dark ? night.border : "#fffdf8"
  },
  name: { color: dark ? night.ink : colors.ink, fontSize: 26, lineHeight: 32, fontWeight: "400" },
  muted: { color: dark ? night.muted : colors.cocoa, fontSize: 14, lineHeight: 20, fontWeight: "400" },
  heroChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  priceChip: { alignSelf: "flex-start", backgroundColor: dark ? night.raised : "#e8ddf8", borderRadius: 22 },
  priceText: { color: dark ? night.ink : colors.ink, fontSize: 14, fontWeight: "400" },
  onlineChip: { alignSelf: "flex-start", backgroundColor: dark ? night.positive : "#f2ffe9", borderRadius: 22 },
  offlineChip: { backgroundColor: dark ? night.raised : "#eeeeee" },
  onlineText: { color: dark ? night.green : colors.success, fontSize: 14, fontWeight: "400" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  bio: { color: dark ? night.muted : colors.cocoa, fontSize: 15, lineHeight: 23 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  actionButton: { flexGrow: 1, flexBasis: 140, minWidth: 0, borderRadius: 12 },
  actionContent: { minHeight: 48 },
  actionLabel: { fontWeight: "400", marginHorizontal: spacing.sm },
  section: {
    borderWidth: 1,
    borderColor: dark ? night.border : colors.border,
    backgroundColor: dark ? night.surface : "#fffdf8",
    borderRadius: 16,
    padding: spacing.lg,
    gap: spacing.md
  },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  sectionTitle: { color: dark ? night.ink : colors.ink, fontSize: 18, lineHeight: 24, fontWeight: "400" },
  detailChip: {
    maxWidth: "100%",
    backgroundColor: dark ? night.surface : "#fff9e8",
    borderWidth: 1,
    borderColor: dark ? night.border : colors.border,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  detailChipText: { color: dark ? night.ink : colors.ink, fontSize: 14, fontWeight: "400" },
  detailRows: { borderTopWidth: 1, borderTopColor: dark ? night.border : colors.border },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: dark ? night.border : colors.border,
    paddingVertical: spacing.sm
  },
  detailLabel: { flex: 0.82, color: dark ? night.muted : colors.cocoa, fontSize: 12, lineHeight: 17, fontWeight: "400" },
  detailValue: { flex: 1.18, color: dark ? night.ink : colors.ink, fontSize: 13, lineHeight: 18, fontWeight: "400", textAlign: "right" }
}));
