import { createAppStyles, night } from "@/hooks/useAppStyles";
import { Screen } from "@/components/Screen";
import { DirectChatButton } from "@/components/DirectChatButton";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Avatar, Badge, Text, useTheme } from "react-native-paper";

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
import { homePalette as palette, spacing } from "@/constants/theme";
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
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const actions = mode === "chat" || mode === "call" ? mode : "all";
  const query = useAstrologers();
  const { personId, isAstrologer } = useVoiceIdentity();
  const { data: appointments } = useVoiceAppointments(isAstrologer || actions === "chat" ? "" : personId);
  const [filters, setFilters] = useState<AstrologerFilterState>(defaultAstrologerFilters);
  const [filterVisible, setFilterVisible] = useState(false);

  const [search, setSearch] = useState("");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const data = useMemo(() => query.data ?? [], [query.data]);
  const filterOptions = useMemo(() => getAstrologerFilterOptions(data), [data]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return filterAstrologers(data, filters).filter(item => {
      if (onlineOnly && !(item.online ?? item.isOnline)) return false;
      return !term || [getName(item), getSkills(item), item.specialization]
        .some(value => value?.toLowerCase().includes(term));
    });
  }, [data, filters, onlineOnly, search]);
  const activeFilterCount = getActiveAstrologerFilterCount(filters);

  if (query.isLoading) return <LoadingState label="Loading astrologers" />;
  if (query.isError) {
    return (
      <Screen onRefresh={() => query.refetch()}>
        <ErrorState message="Unable to load astrologers" onRetry={() => query.refetch()} />
      </Screen>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <LinearGradient colors={dark ? night.background : palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={styles.page}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("Back")} style={styles.icon}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/astrologer")}>
            <MaterialCommunityIcons name="arrow-left" size={26} color={dark ? night.ink : palette.ink} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>{t("Astrologers")}</Text>
          <LanguageSelector compact />
        </View>
        <View style={styles.toolbar}>
          <View style={styles.search}>
            <MaterialCommunityIcons name="magnify" size={22} color={dark ? night.muted : palette.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              returnKeyType="search"
              placeholder={t("Search by name or expertise")}
              accessibilityLabel={t("Search by name or expertise")}
              placeholderTextColor={dark ? night.muted : palette.muted}
              style={styles.input}
            />
            {!!search && (
              <Pressable accessibilityRole="button" accessibilityLabel={t("Clear search")} hitSlop={10} onPress={() => setSearch("")}>
                <MaterialCommunityIcons name="close-circle" size={19} color={dark ? night.muted : palette.muted} />
              </Pressable>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("Filters")} style={styles.filters} onPress={() => setFilterVisible(true)}>
            <MaterialCommunityIcons name="tune-variant" size={23} color={dark ? night.ink : palette.ink} />
            {!!activeFilterCount && <Badge style={styles.badge}>{activeFilterCount}</Badge>}
          </Pressable>
        </View>
        <FlatList
          alwaysBounceVertical
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          style={styles.list}
          contentContainerStyle={styles.content}
          data={filtered}
          keyExtractor={(item, index) => item.publicId || item.email || String(index)}
          renderItem={({ item }) => (
            <AstrologerResultCard actions={actions} astrologer={item} appointment={appointments?.find(
              (appointment) => appointment.astrologerPublicUuid === item.publicId
            )} />
          )}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          ListHeaderComponent={(
            <View style={styles.summary}>
              <Text style={styles.count}>{filtered.length} {t(filtered.length === 1 ? "astrologer" : "astrologers")}</Text>
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: onlineOnly }}
                style={styles.onlineToggle} onPress={() => setOnlineOnly(value => !value)}>
                <Text style={styles.meta}>{t("Online now")}</Text>
                <View style={[styles.track, onlineOnly && styles.enabled]}><View style={styles.thumb} /></View>
              </Pressable>
            </View>
          )}
          ListEmptyComponent={<EmptyState title="No astrologers found" description="Try changing the search or filters." />}
        />
        <AstrologerBottomNav active={actions === "all" ? null : actions} homeDesign />
      </LinearGradient>
      <AstrologerFilterModal
        filters={filters}
        onChange={setFilters}
        onClose={() => setFilterVisible(false)}
        options={filterOptions}
        visible={filterVisible}
      />
    </SafeAreaView>
  );
}

function AstrologerResultCard({ astrologer, appointment, actions }: {
  astrologer: Astrologer;
  appointment?: VoiceAppointment;
  actions: "chat" | "call" | "all";
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const name = getName(astrologer);
  const skills = getSkills(astrologer);
  const years = astrologer.yearsOfExperience;
  const languages = splitAstrologerValues(astrologer.language || astrologer.languagesKnown).join(", ");
  const rating = astrologer.averageRating ?? astrologer.rating;
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const online = astrologer.online ?? astrologer.isOnline;
  const profileImage = getAstrologerProfileImage(astrologer);
  const routeId = getAstrologerRouteId(astrologer);
  const openDetails = () => {
    if (routeId) router.push(`/astrologers/${routeId}`);
  };

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={name} disabled={!routeId}
        style={({ pressed }) => [styles.profile, pressed && styles.pressed]} onPress={openDetails}>
        <View style={styles.portrait}>
          <View style={[styles.photo, online && styles.onlineRing]}>
            {profileImage ? (
              <Avatar.Image size={72} source={{ uri: profileImage }} style={styles.avatar} />
            ) : (
              <Avatar.Text size={72} label={initials || "AA"} style={styles.avatar} labelStyle={styles.initials} />
            )}
          </View>
          {typeof online === "boolean" && (
            <View style={styles.line}>
              <View style={[styles.dot, online && styles.green]} />
              <Text style={[styles.meta, online && styles.available]}>{t(online ? "Online" : "Offline")}</Text>
            </View>
          )}
        </View>
        <View style={styles.info}>
          <View style={styles.line}>
            <Text style={styles.name} numberOfLines={2}>{name}</Text>
            {typeof rating === "number" && rating > 0 && rating <= 5 && (
              <View style={styles.rating}>
                <MaterialCommunityIcons name="star" size={15} color={dark ? night.ink : "#B96B00"} />
                <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
              </View>
            )}
            {!!routeId && <MaterialCommunityIcons name="chevron-right" size={20} color={dark ? night.muted : palette.muted} />}
          </View>
          <Text style={styles.skills} numberOfLines={2}>{t(skills)}</Text>
          {!!languages && (
            <View style={styles.line}>
              <MaterialCommunityIcons name="translate" size={15} color={dark ? night.muted : palette.muted} />
              <Text style={styles.meta} numberOfLines={1}>{languages}</Text>
            </View>
          )}
          <View style={styles.details}>
            {years != null && years !== "" && (
              <Text style={styles.meta}>{Number.isFinite(Number(years)) ? `${years} ${t(Number(years) === 1 ? "year" : "years")}` : years}</Text>
            )}
            {astrologer.pricePerMinute != null && <Text style={styles.price}>₹{astrologer.pricePerMinute}/{t("min")}</Text>}
          </View>
        </View>
      </Pressable>
      <View style={styles.actions}>
        {actions !== "call" && (
          <DirectChatButton astrologerId={astrologer.publicId} name={name} mode="text" textColor={dark ? night.green : palette.green}
            style={styles.chat} contentStyle={styles.actionContent} labelStyle={styles.label} />
        )}
        {actions !== "chat" && (
          <View style={styles.booking}>
            <VoiceBookingButton card showDirectCall astrologerId={astrologer.publicId} name={name} image={profileImage}
              appointment={appointment} buttonColor={palette.green} textColor="#FFFFFF" style={styles.book}
              contentStyle={styles.actionContent} labelStyle={styles.label} largeCallButton />
          </View>
        )}
      </View>
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[1] },
  page: { flex: 1, alignSelf: "center", width: "100%", maxWidth: 430 },
  header: { flexDirection: "row", alignItems: "center", minHeight: 56, paddingHorizontal: spacing.md, gap: spacing.sm, zIndex: 2 },
  icon: { width: 36, height: 44, justifyContent: "center", alignItems: "center" },
  title: { flex: 1, fontSize: 21, fontWeight: "700", color: dark ? night.ink : palette.ink },
  toolbar: { flexDirection: "row", paddingHorizontal: spacing.lg, gap: 10, paddingVertical: spacing.xs },
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: dark ? night.surface : "#FFFEF9", borderRadius: 16, borderColor: dark ? night.border : "#E6D79B", borderWidth: 1 },
  input: { flex: 1, fontSize: 14, color: dark ? night.ink : palette.ink, minHeight: 46 },
  filters: { width: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: dark ? night.raised : "#F6E11C" },
  badge: { position: "absolute", top: -5, right: -4, backgroundColor: palette.green, color: "#FFFFFF" },
  list: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: 104, gap: spacing.md },
  summary: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: -8 },
  count: { flex: 1, fontSize: 15, color: dark ? night.ink : palette.ink, fontWeight: "600" },
  onlineToggle: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  track: { width: 34, height: 20, padding: 3, borderRadius: 10, backgroundColor: dark ? night.raised : "#B5B5A1" },
  enabled: { alignItems: "flex-end", backgroundColor: palette.green },
  thumb: { width: 14, height: 14, borderRadius: 7, backgroundColor: dark ? night.surface : "#FFFFFF" },
  card: { borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, borderRadius: 24, backgroundColor: dark ? night.raised : palette.card, padding: 14, gap: 14,
    shadowColor: "#60481F", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.09, shadowRadius: 7, elevation: 2 },
  profile: { flexDirection: "row", alignItems: "center", gap: 14 },
  pressed: { opacity: 0.76 },
  portrait: { alignItems: "center", gap: 6 },
  photo: { padding: 2, borderRadius: 40, borderWidth: 2, borderColor: dark ? night.border : "#F5E4AC" },
  onlineRing: { borderColor: dark ? night.border : palette.green },
  avatar: { backgroundColor: dark ? night.raised : "#F5E4AC" },
  initials: { color: dark ? night.gold : "#621D16", fontWeight: "600", fontSize: 23 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: dark ? night.raised : "#909090" },
  green: { backgroundColor: palette.green },
  available: { color: dark ? night.green : "#08773C", fontWeight: "600" },
  info: { flex: 1, gap: 5 },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  name: { flex: 1, fontWeight: "700", fontSize: 17, lineHeight: 22, color: dark ? night.ink : palette.ink },
  rating: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 10, backgroundColor: dark ? night.raised : "#FCEFC7" },
  ratingText: { color: dark ? night.ink : palette.ink, fontSize: 12, fontWeight: "600" },
  skills: { color: dark ? night.gold : "#621D16", fontSize: 14, lineHeight: 19 },
  meta: { flexShrink: 1, color: dark ? night.muted : palette.muted, fontSize: 13, lineHeight: 18 },
  details: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, justifyContent: "space-between" },
  price: { color: dark ? night.ink : palette.ink, fontWeight: "700", fontSize: 15 },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  chat: { flex: 1, backgroundColor: dark ? night.raised : "#E5EFDC", borderRadius: 14 },
  booking: { flex: 2 },
  book: { borderRadius: 14 },
  actionContent: { minHeight: 44, height: "auto" },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600", marginHorizontal: 3, marginVertical: 6 },
}));
