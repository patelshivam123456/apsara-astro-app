import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { DirectChatButton } from "@/components/DirectChatButton";
import { useFeatureAccess } from "@/components/SubscriptionGate";
import { useCallback, useMemo, useState } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Badge, IconButton, Text, useTheme } from "react-native-paper";
import Svg, { Image as SvgImage } from "react-native-svg";

import {
  AstrologerFilterModal,
  AstrologerFilterState,
  defaultAstrologerFilters,
  filterAstrologers,
  getActiveAstrologerFilterCount,
  getAstrologerFilterOptions,
  getAstrologerRouteId,
  splitAstrologerValues
} from "@/components/AstrologerFilters";
import { AstrologerBottomNav, AstrologerSideDrawer } from "@/components/AstrologerNavigation";
import { VoiceBookingButton } from "@/components/VoiceBookingButton";
import { useVoiceAppointments, useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { HomeToolIcon, type HomeToolIconName } from "@/components/HomeToolIcon";
import { HomeHoroscope } from "@/components/horoscope_comp/HomeHoroscope";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ApiSubscriptionStatusCard as SubscriptionStatusCard } from "@/components/ApiSubscriptionStatusCard";
import { colors, homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useAstrologers } from "@/hooks/useAstrologers";
import { useAuthStore } from "@/store/auth.store";
import { useWalletAccess, useWalletBalance } from "@/hooks/useWalletBalance";
import { formatWalletAmount } from "@/services/wallet.service";
import { Astrologer } from "@/types/api";
import { getAstrologerProfileImage } from "@/utils/astrologerProfileImage";
import { decodeAccessToken } from "@/utils/jwt";
import { getUserDisplayName, getUserPublicId } from "@/utils/user";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

type HomeService = { label: string; route?: string } & (
  { artwork: HomeToolIconName; icon?: never } | { artwork?: never; icon: IconName }
);

const services: HomeService[] = [
  { label: "Kundali", artwork: "kundali", route: "/kundali-pdf" },
  { label: "Numerology", artwork: "numerology", route: "/astrologer/numerology" },
  { label: "Horoscope", artwork: "horoscope", route: "/astrologer/my-horoscope" },
  { label: "Compatibility", artwork: "compatibility", route: "/match-making-pdf" },
  { label: "E-Pooja", artwork: "pooja" },
  { label: "Muhurta", icon: "calendar-star" },
  { label: "Today's Panchang", icon: "script-text-outline" }
];

const fallbackExperts: Astrologer[] = [
  { displayName: "Mrinali", specialization: "Numerologist", pricePerMinute: 30, yearsOfExperience: 8 },
  { displayName: "Abhimanyu", specialization: "Astrologer", pricePerMinute: 40, yearsOfExperience: 10 },
  { displayName: "Deepak", specialization: "Vastu Expert", pricePerMinute: 50, yearsOfExperience: 12 },
  { displayName: "Ananya", specialization: "Tarot Reader", pricePerMinute: 35, yearsOfExperience: 7 },
  { displayName: "Rajesh", specialization: "Vedic Astrology", pricePerMinute: 45, yearsOfExperience: 12 },
  { displayName: "Kavita", specialization: "Palmistry", pricePerMinute: 30, yearsOfExperience: 6 }
];

export function AstrologerDashboardScreen() {
  const styles = useStyles();
  const { dark } = useTheme();
  const requireFeature = useFeatureAccess();
  const { width } = useWindowDimensions();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [comingSoonService, setComingSoonService] = useState("");
  const [filters, setFilters] = useState<AstrologerFilterState>(defaultAstrologerFilters);
  const [filterVisible, setFilterVisible] = useState(false);
  const [comingSoonOpacity] = useState(() => new Animated.Value(0));
  const pageRefresh = usePageRefresh({ queries: ["astrologers", "wallet-balance", "horoscope", "voice-appointments", "subscription-access"] });
  const { t } = useTranslation();
  const roles = useAuthStore((state) => state.roles);
  const isAuthLoaded = useAuthStore((state) => state.isAuthLoaded);
  const isAstrologer = roles.includes("ROLE_ASTROLOGER");
  const showAstrologerList = isAuthLoaded && !isAstrologer;
  const astrologers = useAstrologers(showAstrologerList);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const { refetch: refetchAstrologers } = astrologers;
  useFocusEffect(useCallback(() => {
    if (showAstrologerList && !isLoggedIn) {
      void refetchAstrologers({ cancelRefetch: false });
    }
  }, [showAstrologerList, isLoggedIn, refetchAstrologers]));

  const user = useAuthStore((state) => state.user);
  const walletAccess = useWalletAccess();
  const walletBalance = useWalletBalance();
  const balanceLabel = walletBalance.data !== undefined ? formatWalletAmount(walletBalance.data) : walletBalance.isError ? "—" : "…";
  const accessToken = useAuthStore((state) => state.accessToken);
  const userPublicId = getUserPublicId(user, accessToken);
  const claims = useMemo(() => decodeAccessToken(accessToken), [accessToken]);
  const name = [
    getUserDisplayName(user),
    user && [user.firstName, user.middleName, user.lastName].filter(Boolean).join(" "),
    claims?.name,
    [claims?.firstName, claims?.lastName].filter(Boolean).join(" ")
  ].map((value) => value?.trim()).find((value) => value && !value.includes("@") && /\p{L}/u.test(value))
    || t("Client");
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  const profileRoute = isAstrologer ? "/astrologer/profile-me" : "/client-profile";
  const homeExperts = useMemo(() => {
    const data = astrologers.data?.length ? astrologers.data : fallbackExperts;
    return data;
  }, [astrologers.data]);
  const filterOptions = useMemo(() => getAstrologerFilterOptions(homeExperts), [homeExperts]);
  const filteredHomeExperts = useMemo(() => filterAstrologers(homeExperts, filters), [filters, homeExperts]);
  const expertSections = useMemo(() => groupExperts(filteredHomeExperts), [filteredHomeExperts]);
  const activeFilterCount = getActiveAstrologerFilterCount(filters);

  const showComingSoon = (label: string) => {
    setComingSoonService(label);
    comingSoonOpacity.stopAnimation();
    comingSoonOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(comingSoonOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
      Animated.timing(comingSoonOpacity, { toValue: 0, duration: 140, useNativeDriver: true }),
      Animated.timing(comingSoonOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
      Animated.timing(comingSoonOpacity, { toValue: 0, duration: 900, useNativeDriver: true })
    ]).start(() => setComingSoonService(""));
  };

  const openDirectory = () => router.push("/astrologers");

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.phone}>
        <LinearGradient
          colors={dark ? night.background : palette.background}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.85 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("Menu")} style={styles.iconTap} onPress={() => setDrawerOpen(true)}>
            <MaterialCommunityIcons name="menu" size={27} color={dark ? night.ink : palette.ink} />
          </Pressable>
          <View style={styles.brand} accessible accessibilityLabel="Apsra Astro">
            <View style={styles.logoFrame}>
              <Image source={require("@/assets/apsra-astro-logo.png")} resizeMode="contain" style={styles.headerLogo} />
            </View>
            <View style={styles.wordmarkFrame}>
              <Svg width="100%" height={20} viewBox="110 709 1344 182">
                <SvgImage width={1564} height={1600} href={require("@/assets/apsra-astro-wordmark.png")} />
              </Svg>
            </View>
          </View>
          {walletAccess ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${t("Wallet Balance")} ${balanceLabel}`} style={styles.wallet} onPress={() => router.push("/wallet")}>
              <MaterialCommunityIcons name="wallet-outline" size={17} color={dark ? night.gold : "#621D16"} />
              <Text style={styles.walletText} numberOfLines={1} adjustsFontSizeToFit>{balanceLabel}</Text>
              <MaterialCommunityIcons name="plus-circle" size={19} color={dark ? night.green : palette.green} />
            </Pressable>
          ) : null}
          <LanguageSelector compact />
          <View style={styles.notification} accessible accessibilityLabel={t("Notifications")}>
            <MaterialCommunityIcons name="bell-outline" size={25} color={dark ? night.ink : palette.ink} />
            <View style={styles.notificationDot} />
          </View>
        </View>
        <ScrollView {...pageRefresh} style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {isLoggedIn ? (
            <View style={styles.profileRow}>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Profile")} style={styles.avatar} onPress={() => router.push(profileRoute as never)}>
                <Text style={styles.avatarText}>{initials}</Text>
              </Pressable>
              <View style={styles.profileCopy}>
                <Text style={styles.welcome}>{t("Welcome Back")}</Text>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
              </View>
            </View>
          ) : null}

          {showAstrologerList ? (
            <Pressable accessibilityRole="button" style={styles.search} onPress={openDirectory}>
              <MaterialCommunityIcons name="magnify" size={18} color={dark ? night.muted : palette.muted} />
              <Text style={styles.searchLabel}>{t("Find astrologers")}</Text>
              <MaterialCommunityIcons name="chevron-right" size={17} color={dark ? night.muted : palette.muted} />
            </Pressable>
          ) : null}

          <LinearGradient
            colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]}
            locations={[0.0009, 0.4904, 0.9991]}
            start={{ x: 0, y: 0.498 }}
            end={{ x: 1, y: 0.502 }}
            style={styles.banner}
          >
            <Image source={require("@/assets/home-banner-zodiac.png")} resizeMode="contain" style={styles.bannerZodiac} />
            <Image source={require("@/assets/home-banner-astrologer.png")} resizeMode="contain" style={styles.bannerPortrait} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.bannerTitle, width < 360 && styles.bannerTitleCompact]}>{t("Talk to an Astrologer")}</Text>
            <Text style={styles.bannerDescription}>{t("Get personalized guidance for your life, career, and relationships.")}</Text>
            {showAstrologerList ? (
              <View style={styles.bannerActions}>
                <BannerAction icon="chat-outline" label={t("Chat with Astrologer")} onPress={openDirectory} />
                <BannerAction icon="phone" label={t("Call with Astrologer")} onPress={openDirectory} />
              </View>
            ) : null}
          </LinearGradient>

          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={[styles.serviceRail, showAstrologerList && styles.serviceRailBeforeExperts]}>
              {services.map((service, index) => (
                <Pressable
                  key={service.label}
                  accessibilityRole="button"
                  onPress={service.route ? async () => {
                    if (service.route?.includes("numerology") && !(await requireFeature("numerology"))) return;
                    router.push(service.route as never);
                  } : () => showComingSoon(service.label)}
                  style={({ pressed }) => [styles.serviceItem, index === 0 && styles.firstServiceItem, service.artwork === "compatibility" && styles.compatibilityItem, pressed && styles.pressed]}
                >
                  <LinearGradient colors={["#FFB52E", "#E87900"]} style={styles.serviceCircle}>
                    {service.artwork ? (
                      <HomeToolIcon name={service.artwork} />
                    ) : (
                      <MaterialCommunityIcons name={service.icon} size={29} color="#FFFFFF" />
                    )}
                  </LinearGradient>
                  {comingSoonService === service.label ? (
                    <Animated.Text style={[styles.serviceText, { opacity: comingSoonOpacity }]}>{t("Coming Soon")}</Animated.Text>
                  ) : (
                    <Text style={styles.serviceText} numberOfLines={service.artwork === "compatibility" ? 1 : 2}>{t(service.label)}</Text>
                  )}
                </Pressable>
              ))}
            </ScrollView>

            {showAstrologerList ? (
              <ExpertSections
                sections={expertSections}
                activeFilterCount={activeFilterCount}
                onViewAll={openDirectory}
                onFilter={() => setFilterVisible(true)}
              />
            ) : null}
          </View>

          <HomeHoroscope />

          {isLoggedIn ? (
            <View style={styles.profileStats}>
              <StatPill label={t("Queue")} value="12" />
              <StatPill label={t("Reports")} value="08" />
              <StatPill label={t("Rating")} value="4.8" />
            </View>
          ) : null}
          {userPublicId ? <SubscriptionStatusCard userPublicId={userPublicId} compact /> : null}

          <View style={styles.trustRow}>
            <TrustItem icon="account-check" label={t("Verified Professionals")} />
            <TrustItem icon="lock" label={t("Confidential Consultation")} />
            <TrustItem icon="cash-lock" label={t("Secure Payment Gateway")} />
          </View>
        </ScrollView>

        <AstrologerBottomNav homeDesign />
        {showAstrologerList ? (
          <AstrologerFilterModal
            filters={filters}
            onChange={setFilters}
            onClose={() => setFilterVisible(false)}
            options={filterOptions}
            visible={filterVisible}
          />
        ) : null}
        <AstrologerSideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} name={name} />
      </View>
    </SafeAreaView>
  );
}

function BannerAction({ icon, label, onPress }: { icon: IconName; label: string; onPress?: () => void }) {
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={[styles.bannerAction, !onPress && styles.bannerActionDisabled]}>
      <MaterialCommunityIcons name={icon} size={15} color="#FFFFFF" />
      <Text style={styles.bannerActionText} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

const expertCategories = [
  { title: "Vedic Astrologers", pattern: /vedic/i },
  { title: "Numerologist Profile", pattern: /numerolog/i },
  { title: "Tarot Consultant", pattern: /tarot/i },
  { title: "Vastu Consultation", pattern: /vaastu|vastu/i },
  { title: "Consultation with Palmist", pattern: /palm/i },
  { title: "Consultation with Graphologist", pattern: /grapholog|handwriting/i },
];

function groupExperts(experts: Astrologer[]) {
  const sections = new Map<string, { title: string; experts: Astrologer[] }>(
    expertCategories.map(({ title }) => [title.toLowerCase(), { title, experts: [] }])
  );

  for (const expert of experts) {
    const specialization = expert.specialization?.trim() || "";
    const skills = splitAstrologerValues(expert.expertise);
    const category = expertCategories.find(({ pattern }) => pattern.test(specialization))
      ?? expertCategories.find(({ pattern }) => skills.some((skill) => pattern.test(skill)));
    const specialty = specialization || skills[0] || "";
    const title = category?.title || (/^(?:astrologer|astrology)?$/i.test(specialty) ? "Astrologers" : specialty);
    const key = title.toLowerCase();
    const section = sections.get(key);
    if (section) {
      section.experts.push(expert);
    } else {
      sections.set(key, { title, experts: [expert] });
    }
  }

  return Array.from(sections.values()).filter(({ experts }) => experts.length > 0);
}

function getExpertName(astrologer: Astrologer) {
  return astrologer.displayName || astrologer.fullName || [astrologer.firstName, astrologer.lastName].filter(Boolean).join(" ") || "Apsara Expert";
}

function ExpertSections({ sections, activeFilterCount, onViewAll, onFilter }: {
  sections: ReturnType<typeof groupExperts>;
  activeFilterCount: number;
  onViewAll: () => void;
  onFilter: () => void;
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const { personId, isAstrologer } = useVoiceIdentity();
  const { data: appointments } = useVoiceAppointments(isAstrologer ? "" : personId);
  const rows = sections.length ? sections : [{ title: "Astrologers", experts: [] }];

  return (
    <View style={styles.expertSections}>
      {rows.map(({ title, experts }, sectionIndex) => (
        <View key={title}>
          <View style={styles.sectionTitle}>
            <Text style={styles.sectionText}>{t(title)}</Text>
            {sectionIndex === 0 ? (
              <View>
                <IconButton accessibilityLabel={t("Filters")} icon="tune-variant" iconColor={dark ? night.ink : palette.ink} size={16} onPress={onFilter} style={styles.sectionFilter} />
                {activeFilterCount ? <Badge style={styles.sectionFilterBadge}>{activeFilterCount}</Badge> : null}
              </View>
            ) : null}
            <Pressable accessibilityRole="button" onPress={onViewAll} style={styles.viewAllButton}>
              <Text style={styles.viewAll}>{t("View all")}</Text>
              <MaterialCommunityIcons name="chevron-right" size={15} color={dark ? night.muted : palette.muted} />
            </Pressable>
          </View>
          {experts.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.expertCarousel}>
              {experts.map((astrologer, index) => {
                const name = getExpertName(astrologer);
                const experience = astrologer.yearsOfExperience;
                const profileImage = getAstrologerProfileImage(astrologer);
                const routeId = getAstrologerRouteId(astrologer);
                const languages = splitAstrologerValues(astrologer.language || astrologer.languagesKnown)
                  .map((language) => ({ hindi: "Hin", english: "Eng" })[language.toLowerCase()] ?? language);
                const skills = [astrologer.specialization, ...splitAstrologerValues(astrologer.expertise)].filter(Boolean);
                const online = astrologer.online ?? astrologer.isOnline;
                const rating = astrologer.averageRating ?? astrologer.rating;
                const showRating = typeof rating === "number" && rating > 0 && rating <= 5;
                return (
                  <View key={astrologer.publicId || astrologer.email || `${name}-${index}`} style={styles.expertCard}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={name}
                      style={({ pressed }) => [styles.expertProfile, pressed && styles.pressed]}
                      onPress={() => router.push(routeId ? `/astrologers/${routeId}` : "/astrologers")}
                    >
                      <View style={[styles.expertPhoto, online === true && styles.onlineBorder]}>
                        {profileImage ? (
                          <Image source={{ uri: profileImage }} resizeMode="cover" style={styles.expertAvatarImage} />
                        ) : (
                          <Text style={styles.expertInitial}>{name.trim().charAt(0).toUpperCase() || "A"}</Text>
                        )}
                        {typeof online === "boolean" ? (
                          <View style={[styles.onlineDot, !online && styles.offlineDot]} />
                        ) : null}
                        {showRating ? (
                          <View style={styles.ratingBadge}>
                            <MaterialCommunityIcons name="star" size={12} color={dark ? night.gold : "#F6D605"} />
                            <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.expertName} numberOfLines={1}>{name}</Text>
                      <Text style={styles.expertRole} numberOfLines={1}>{t([...new Set(skills)].join(", ") || "Astrologer")}</Text>
                      <View style={styles.expertMetaRow}>
                        <Text style={styles.expertMeta} numberOfLines={1}>{languages.length ? languages.join(", ") : experience ? formatExperience(experience) : t("New")}</Text>
                        <Text style={styles.price} numberOfLines={1}>₹{astrologer.pricePerMinute || 30}/min</Text>
                      </View>
                    </Pressable>
                    <DirectChatButton astrologerId={astrologer.publicId} name={name} mode="text"
                      style={styles.chatPill} contentStyle={styles.bookingContent} labelStyle={styles.bookingLabel} textColor={dark ? night.green : palette.green} />
                    {astrologer.publicId ? (
                      <VoiceBookingButton
                        astrologerId={astrologer.publicId}
                        name={name}
                        image={profileImage}
                        card
                        showDirectCall
                        buttonColor={palette.green}
                        textColor="#FFFFFF"
                        style={styles.bookingButton}
                        contentStyle={styles.bookingContent}
                        labelStyle={styles.bookingLabel}
                        appointment={appointments?.find((item) => item.astrologerPublicUuid === astrologer.publicId)}
                      />
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={styles.viewAll}>{t("No astrologers found")}</Text>
          )}
        </View>
      ))}
    </View>
  );
}

function formatExperience(experience: number | string) {
  const years = Number(experience);
  if (Number.isFinite(years)) {
    return `${experience} ${years === 1 ? "year" : "years"}`;
  }
  return String(experience).toLowerCase().includes("year") ? String(experience) : `${experience} years`;
}

function TrustItem({ icon, label }: { icon: IconName; label: string }) {
  const styles = useStyles();
  const { dark } = useTheme();
  return (
    <View style={styles.trustItem}>
      <View style={styles.trustCircle}>
        <MaterialCommunityIcons name={icon} size={28} color={dark ? night.ink : palette.ink} />
      </View>
      <Text style={styles.trustText} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}>{label}</Text>
    </View>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.statPill}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.72}>{label}</Text>
    </View>
  );
}

const expertActionHeight = 24;
const homeSectionGap = 14;
const homeContentInset = 16;
const serviceIconSize = 56;

const useStyles = createAppStyles((dark) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : "#FFFDD6" },
  phone: { flex: 1, alignSelf: "center", width: "100%", maxWidth: 430 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: homeContentInset, paddingBottom: 88, gap: homeSectionGap },
  header: { minHeight: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 5, zIndex: 2 },
  iconTap: { height: 44, width: 32, justifyContent: "center", alignItems: "center" },
  brand: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 4 },
  logoFrame: { width: 36, height: 34, overflow: "hidden", alignItems: "center" },
  headerLogo: { width: 44, height: 40 },
  wordmarkFrame: { flex: 1, minWidth: 0, maxWidth: 128, height: 20, mixBlendMode: "multiply" },
  notification: { width: 32, height: 44, justifyContent: "center", alignItems: "center" },
  notificationDot: { position: "absolute", top: 11, right: 7, width: 9, height: 9, borderRadius: 5, backgroundColor: "#F40000", borderWidth: 1, borderColor: dark ? night.border : "#FEFEF6" },
  wallet: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 33, maxWidth: 106, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", borderRadius: 10, paddingHorizontal: 7, backgroundColor: dark ? night.surface : "#FFFDF6" },
  walletText: { flexShrink: 1, color: dark ? night.ink : palette.ink, fontSize: 13, fontWeight: "700" },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  profileCopy: { flex: 1 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: dark ? night.raised : "#F1D886", alignItems: "center", justifyContent: "center" },
  avatarText: { color: dark ? night.gold : "#621D16", fontSize: 15, fontWeight: "800" },
  welcome: { color: dark ? night.muted : palette.muted, fontSize: 12 },
  name: { color: dark ? night.ink : palette.ink, fontSize: 17, fontWeight: "700" },
  search: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: dark ? night.border : "#E8E5D9", backgroundColor: dark ? night.surface : "#FFFFFF" },
  searchLabel: { flex: 1, color: dark ? night.muted : palette.muted, fontSize: 14 },
  banner: { position: "relative", overflow: "hidden", borderRadius: 20, minHeight: 142, padding: 12, justifyContent: "center", gap: 6 },
  bannerZodiac: { position: "absolute", width: 260, height: 173, right: -32, top: -26, opacity: 0.55 },
  bannerPortrait: { position: "absolute", width: 158, height: 158, right: -10, bottom: 0 },
  bannerTitle: { color: dark ? night.ink : palette.ink, fontFamily: "serif", fontSize: 23, fontWeight: "700", width: "77%" },
  bannerTitleCompact: { fontSize: 19 },
  bannerDescription: { color: dark ? night.gold : "#514617", fontSize: 12, lineHeight: 16, maxWidth: "65%" },
  bannerActions: { flexDirection: "row", gap: 7, marginTop: 6 },
  bannerAction: { flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: palette.green, paddingHorizontal: 6, paddingVertical: 4, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  bannerActionDisabled: { backgroundColor: "#426F41" },
  bannerActionText: { flexShrink: 1, fontSize: 10, color: "#FFFFFF", fontWeight: "700" },
  rail: { marginHorizontal: -homeContentInset },
  serviceRailBeforeExperts: { paddingBottom: 0 },
  serviceRail: { gap: 10, paddingHorizontal: homeContentInset, paddingVertical: 5 },
  serviceItem: { width: 80, alignItems: "center", gap: 6 },
  firstServiceItem: { width: serviceIconSize },
  compatibilityItem: { width: "auto", minWidth: 80, flexShrink: 0 },
  serviceCircle: { width: serviceIconSize, height: serviceIconSize, borderRadius: serviceIconSize / 2, alignItems: "center", justifyContent: "center", shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 3 },
  serviceText: { color: dark ? night.ink : palette.ink, fontSize: 13, lineHeight: 17, textAlign: "center", fontWeight: "600" },
  pressed: { opacity: 0.75 },
  expertSections: { gap: homeSectionGap },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36 },
  sectionText: { flex: 1, fontSize: 15, fontWeight: "700", color: dark ? night.ink : palette.ink },
  sectionFilter: { width: 36, height: 36, margin: 0 },
  sectionFilterBadge: { position: "absolute", top: 0, right: -2, backgroundColor: colors.danger },
  viewAllButton: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  viewAll: { fontSize: 11, color: dark ? night.muted : palette.muted },
  expertCarousel: { gap: 10, paddingHorizontal: homeContentInset, paddingVertical: 5 },
  expertCard: { width: 132, borderRadius: 24, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, backgroundColor: dark ? night.raised : palette.card, padding: 12, gap: 6, shadowColor: "#000000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 2 },
  expertProfile: { flexGrow: 1, gap: 4 },
  expertPhoto: { alignSelf: "center", width: 72, height: 72, borderRadius: 36, marginBottom: 4, backgroundColor: dark ? night.raised : "#F5E4AC", alignItems: "center", justifyContent: "center" },
  onlineBorder: { borderWidth: 2, borderColor: dark ? night.border : palette.green },
  expertAvatarImage: { width: "100%", height: "100%", borderRadius: 36 },
  expertInitial: { color: dark ? night.gold : "#621D16", fontSize: 24, fontWeight: "600" },
  onlineDot: { position: "absolute", bottom: 1, right: 1, width: 16, height: 16, borderRadius: 8, backgroundColor: palette.green, borderWidth: 1, borderColor: dark ? night.border : palette.card },
  offlineDot: { backgroundColor: "#888888" },
  ratingBadge: { position: "absolute", right: -12, top: 0, borderRadius: 9, paddingHorizontal: 4, flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: dark ? night.surface : "#FBF1D8" },
  ratingText: { fontSize: 10, color: dark ? night.ink : palette.ink },
  expertName: { textAlign: "center", fontSize: 14, lineHeight: 18, color: dark ? night.ink : palette.ink, fontWeight: "600" },
  expertRole: { textAlign: "center", fontSize: 12, lineHeight: 16, color: dark ? night.gold : "#621D16", fontWeight: "400" },
  expertMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6, marginBottom: 3, gap: 4 },
  expertMeta: { flexShrink: 1, fontSize: 12, lineHeight: 16, color: dark ? night.ink : palette.ink },
  price: { fontSize: 11, lineHeight: 16, color: dark ? night.ink : palette.ink, fontWeight: "600" },
  chatPill: { height: expertActionHeight, borderRadius: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: dark ? night.raised : "#EBF0E2" },
  bookingButton: { borderRadius: 8, borderColor: dark ? night.border : palette.green },
  bookingContent: { minHeight: expertActionHeight, height: expertActionHeight },
  bookingLabel: { fontSize: 11, lineHeight: 14, fontWeight: "500", marginHorizontal: 2, marginVertical: 0 },
  profileStats: { flexDirection: "row", gap: 8 },
  statPill: { flex: 1, minHeight: 54, borderRadius: 12, backgroundColor: dark ? night.raised : palette.card, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", alignItems: "center", justifyContent: "center" },
  statValue: { color: dark ? night.ink : palette.ink, fontSize: 17, fontWeight: "800" },
  statLabel: { color: dark ? night.muted : palette.muted, fontSize: 11 },
  trustRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  trustItem: { width: "31%", alignItems: "center", gap: 8 },
  trustCircle: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: dark ? night.surface : "#FFFFFF", shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 2 },
  trustText: { textAlign: "center", fontSize: 12, lineHeight: 15, color: dark ? night.ink : palette.ink, fontWeight: "700" }
}));
