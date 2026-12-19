import { DirectChatButton } from "@/components/DirectChatButton";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Avatar, Badge, Button, Chip, IconButton, Text } from "react-native-paper";

import { AstrologerBottomNav } from "@/components/AstrologerNavigation";
import { VoiceBookingButton } from "@/components/VoiceBookingButton";
import { useVoiceAppointments, useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import type { VoiceAppointment } from "@/services/voice.service";
import { LanguageSelector } from "@/components/LanguageSelector";
import {
  AstrologerFilterModal,
  defaultAstrologerFilters,
  filterAstrologers,
  getActiveAstrologerFilterCount,
  getAstrologerFilterOptions,
  getAstrologerRouteId,
  splitAstrologerValues,
  AstrologerFilterState
} from "@/components/AstrologerFilters";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useAstrologers } from "@/hooks/useAstrologers";
import { Astrologer } from "@/types/api";
import { getAstrologerProfileImage } from "@/utils/astrologerProfileImage";

function getName(astrologer: Astrologer) {
  return astrologer.displayName || astrologer.fullName || [astrologer.firstName, astrologer.lastName].filter(Boolean).join(" ") || "Apsara Expert";
}

function getSkills(astrologer: Astrologer) {
  return splitAstrologerValues(astrologer.expertise).join(", ") || astrologer.specialization || "Astrology";
}

export function AstrologerListScreen() {
  const { t } = useTranslation();
  const query = useAstrologers();
  const { personId, isAstrologer } = useVoiceIdentity();
  const { data: appointments } = useVoiceAppointments(isAstrologer ? "" : personId);
  const [filters, setFilters] = useState<AstrologerFilterState>(defaultAstrologerFilters);
  const [filterVisible, setFilterVisible] = useState(false);

  const data = query.data || [];
  const filterOptions = useMemo(() => getAstrologerFilterOptions(data), [data]);
  const filtered = useMemo(() => filterAstrologers(data, filters), [data, filters]);
  const activeFilterCount = getActiveAstrologerFilterCount(filters);

  if (query.isLoading) return <LoadingState label="Loading astrologers" />;
  if (query.isError) {
    return (
      <SafeAreaView style={styles.safe}>
        <ErrorState message="Unable to load astrologers" onRetry={() => query.refetch()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.fixedHeader}>
        <Button mode="text" icon="arrow-left" compact onPress={() => router.back()}>{t("Back")}</Button>
        <Text style={styles.headerTitle}>{t("Astrologers")}</Text>
        <View style={styles.headerActions}>
          <LanguageSelector />
        </View>
      </View>
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={filtered}
        keyExtractor={(item, index) => item.publicId || item.email || String(index)}
        renderItem={({ item }) => (
          <AstrologerResultCard astrologer={item} appointment={appointments?.find(
            (appointment) => appointment.astrologerPublicUuid === item.publicId
          )} />
        )}
        refreshing={query.isRefetching}
        onRefresh={() => query.refetch()}
        ListHeaderComponent={(
          <View style={styles.top}>
            <View style={styles.resultHeader}>
              <View>
                <Text style={styles.resultTitle}>{filtered.length} {t(filtered.length === 1 ? "astrologer" : "astrologers")}</Text>
                <Text style={styles.resultMuted}>{t("Showing matching experts")}</Text>
              </View>
              <View style={styles.filterIconWrap}>
                <IconButton icon="tune-variant" mode="contained-tonal" size={21} onPress={() => setFilterVisible(true)} />
                {activeFilterCount ? <Badge style={styles.filterBadge}>{activeFilterCount}</Badge> : null}
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={<EmptyState title="No astrologers found" description="Try changing the filters." />}
      />
      <AstrologerFilterModal
        filters={filters}
        onChange={setFilters}
        onClose={() => setFilterVisible(false)}
        options={filterOptions}
        visible={filterVisible}
      />
      <AstrologerBottomNav active="home" respectSafeArea />
    </SafeAreaView>
  );
}

function AstrologerResultCard({ astrologer, appointment }: { astrologer: Astrologer; appointment?: VoiceAppointment }) {
  const { t } = useTranslation();
  const name = getName(astrologer);
  const skills = getSkills(astrologer);
  const years = astrologer.yearsOfExperience || "5";
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const online = astrologer.online ?? astrologer.isOnline;
  const profileImage = getAstrologerProfileImage(astrologer);
  const routeId = getAstrologerRouteId(astrologer);
  const openDetails = () => {
    if (routeId) router.push(`/astrologers/${routeId}`);
  };


  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={openDetails}>
      <View style={styles.cardTop}>
        <View style={styles.avatarWrap}>
          {profileImage ? (
            <Avatar.Image size={72} source={{ uri: profileImage }} style={styles.avatarImage} />
          ) : (
            <Avatar.Text size={72} label={initials || "AA"} style={styles.avatar} labelStyle={styles.avatarLabel} />
          )}
          {online === true && <View style={styles.avatarBorder} />}
          <View style={[styles.onlineDot, { backgroundColor: online === false ? "#9a9a9a" : colors.success }]} />
        </View>
        <View style={styles.cardInfo}>
          <Text variant="titleLarge" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.76} style={styles.cardName}>{name}</Text>
          <Text style={styles.cardMeta} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.72}>{years}+ {t("years")} • {t(skills)}</Text>
          <View style={styles.cardBadges}>
            <Chip compact icon="currency-inr" style={styles.priceChip} textStyle={styles.priceText}>₹{astrologer.pricePerMinute || 25}/min</Chip>
            <Chip compact icon={online === false ? "clock-outline" : "check-circle"} style={styles.statusChip} textStyle={styles.statusText}>
              {t(online === false ? "Offline" : "Online")}
            </Chip>
          </View>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={28} color={colors.amber} style={styles.cardChevron} />
      </View>
      <View style={styles.cardActions}>
        <DirectChatButton astrologerId={astrologer.publicId} name={name} textColor={colors.amber} style={styles.outlineAction} contentStyle={styles.actionContent} />
        <VoiceBookingButton showDirectCall astrologerId={astrologer.publicId} name={name} image={profileImage} appointment={appointment} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f7f7f7" },
  list: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: 96, gap: spacing.md },
  top: { gap: spacing.md },
  fixedHeader: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, gap: spacing.sm, backgroundColor: colors.cream, borderBottomWidth: 1, borderBottomColor: "#f0dfae", zIndex: 40 },
  headerTitle: { flex: 1, minWidth: 0, color: colors.blue, fontSize: 16, lineHeight: 20, fontWeight: "900", textAlign: "center" },
  headerActions: { width: 72, flexDirection: "row", justifyContent: "flex-end", zIndex: 45 },
  filterIconWrap: { width: 70, alignItems: "flex-end", justifyContent: "center" },
  filterBadge: { position: "absolute", top: 2, right: 0, backgroundColor: colors.danger },
  resultHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  resultTitle: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: "900" },
  resultMuted: { color: colors.cocoa, fontSize: 12, lineHeight: 16 },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.md,
    shadowColor: "#6b5309",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2
  },
  cardPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  cardTop: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  avatarWrap: { width: 88, alignItems: "center" },
  avatar: { backgroundColor: colors.ink },
  avatarImage: { backgroundColor: colors.surface },
  avatarLabel: { color: colors.lime, fontSize: 24, fontWeight: "900" },
  avatarBorder: { position: "absolute", width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: colors.success },
  onlineDot: { position: "absolute", bottom: 3, right: 11, width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: colors.surface },
  cardInfo: { flex: 1, minWidth: 0, gap: spacing.sm },
  cardName: { color: colors.ink, fontWeight: "900", lineHeight: 30 },
  cardMeta: { color: colors.cocoa, fontSize: 14, lineHeight: 20, fontWeight: "700" },
  cardBadges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  priceChip: { alignSelf: "flex-start", backgroundColor: "#e8ddf8" },
  priceText: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  statusChip: { alignSelf: "flex-start", backgroundColor: "#f2ffe9" },
  statusText: { color: colors.success, fontSize: 12, fontWeight: "900" },
  cardChevron: { marginLeft: spacing.xs },
  cardActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap", paddingLeft: 100 },
  outlineAction: { borderColor: colors.border, borderRadius: 28 },
  actionContent: { minWidth: 96, minHeight: 42 }
});
