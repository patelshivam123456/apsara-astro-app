import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useFeatureAccess } from "@/components/SubscriptionGate";
import { useEffect, useRef, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { SvgCss, SvgCssUri } from "react-native-svg/css";
import { getChartSvg, prepareChartSvg } from "@/utils/chartSvg";
import { router } from "expo-router";
import { Button, Text, useTheme } from "react-native-paper";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { KundaliBanner, KundaliHeader } from "@/components/KundaliHeader";
import { EmptyState } from "@/components/StateViews";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadVerifiedKundaliPdf, generateVerifiedKundaliReport, KundaliBasicAstroDetails, KundaliPlanet, KundaliReportResponse } from "@/services/kundali.service";
import { useAuthStore } from "@/store/auth.store";
import { useKundaliStore } from "@/store/kundali.store";

const tabs = ["Basic", "Horoscope Charts", "Dasha", "Bala", "Jaimini", "KP", "Bhinnashtakvarga", "Yogas", "Dosha"] as const;
type KundaliTab = typeof tabs[number];

const reportKeys: Record<Exclude<KundaliTab, "Basic">, keyof NonNullable<ReturnType<typeof useKundaliStore.getState>["result"]>> = {
  "Horoscope Charts": "horoscopeCharts",
  Dasha: "dasha",
  Bala: "dasha",
  Jaimini: "jaimini",
  KP: "kp",
  Bhinnashtakvarga: "bhinnashtakvarga",
  Yogas: "yogas",
  Dosha: "dosha"
};

export function KundaliPdfResultScreen() {
  const styles = useStyles();
  const requireFeature = useFeatureAccess();
  const { language, t } = useTranslation();
  const insets = useSafeAreaInsets();
  const result = useKundaliStore((state) => state.result);
  const request = useKundaliStore((state) => state.request);
  const setResult = useKundaliStore((state) => state.setResult);
  const [activeTab, setActiveTab] = useState<KundaliTab>("Basic");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const basic = result?.basic;
  const details = basic?.basicAstroDetails;
  const planets = basic?.planetaryPositions?.planets || [];

  const [refreshVersion, setRefreshVersion] = useState(0);
  const reportScroll = useRef<ScrollViewInstance>(null);
  const tabsOffset = useRef(0);
  const handledRefresh = useRef(0);
  const pageRefresh = usePageRefresh({
    busy: refreshing,
    disabled: !request,
    onRefresh: () => setRefreshVersion(value => value + 1)
  });

  useEffect(() => {
    const manual = handledRefresh.current !== refreshVersion;
    handledRefresh.current = refreshVersion;
    if (!request || (!manual && request.language === language)) return;

    let mounted = true;
    const nextRequest = { ...request, language };

    Promise.resolve()
      .then(() => {
        if (!mounted) return null;
        setRefreshing(true);
        setRefreshError("");
        return generateVerifiedKundaliReport(nextRequest);
      })
      .then((response) => {
        if (mounted && response) setResult(response.report, response.request);
      })
      .catch((error) => {
        if (mounted) setRefreshError(getApiErrorMessage(error, "Unable to fetch Kundali details for selected language"));
      })
      .finally(() => {
        if (mounted) setRefreshing(false);
      });

    return () => {
      mounted = false;
    };
  }, [language, request, setResult, refreshVersion]);

  const downloadPdf = async () => {
    const { isLoggedIn, accessToken } = useAuthStore.getState();
    if (!isLoggedIn || !accessToken) {
      Alert.alert(t("Please login first"), t("Please login first to download your Kundali PDF."), [
        { text: t("Cancel"), style: "cancel" },
        { text: t("Login"), onPress: () => router.push("/(auth)/login") }
      ]);
      return;
    }

    if (!request) {
      Alert.alert(t("Download PDF"), t("Please create a Kundali first."));
      return;
    }

    try {
      setDownloadingPdf(true);
      if (!(await requireFeature("kundaliDownload"))) return;
      const response = await downloadVerifiedKundaliPdf({ ...request, language });
      setResult(result || {}, response.request);
      const fileName = `${safeFileName(response.request.fullName || "kundali")}-kundali.pdf`;
      await savePdfToDownloads(fileName, response.fileBase64);
      if (Platform.OS !== "ios") {
        Alert.alert(t("Download PDF"), t("PDF downloaded successfully."));
      }
    } catch (error) {
      Alert.alert(t("Download PDF"), t(getApiErrorMessage(error, "Unable to download PDF file.")));
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <KundaliHeader />

      <ScrollView ref={reportScroll} {...pageRefresh}
        contentContainerStyle={[styles.content, { paddingBottom: 116 + insets.bottom }]}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.bannerWrap}>
          <KundaliBanner
            title={details?.full_name ? `${details.full_name}'s ${t("Kundali")}` : t("Kundali")}
            subtitle={formatBirthLine(details, request)}
          />
        </View>

        <View style={styles.tabsSticky} onLayout={event => { tabsOffset.current = event.nativeEvent.layout.y; }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {tabs.map((tab) => (
              <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: activeTab === tab }} style={[styles.tab, activeTab === tab && styles.tabActive]} onPress={() => setActiveTab(tab)}>
                <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{t(tab)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {refreshing ? <Text style={styles.muted}>{t("Loading response for selected language")}</Text> : null}
        {refreshError ? <Text style={styles.errorText}>{t(refreshError)}</Text> : null}

        {!result ? (
          <EmptyState title="No Kundali result" description="Please create a Kundali first." />
        ) : activeTab === "Basic" ? (
          <>
            <InfoCard title="Basic Astro Details" rows={buildBasicAstroRows(details, request)} />
            <PlanetaryPositions planets={planets} />
          </>
        ) : (
          <KundaliReportTab onNavigate={() => reportScroll.current?.scrollTo({ y: tabsOffset.current, animated: false })} title={activeTab} value={result[reportKeys[activeTab]]} />
        )}
      </ScrollView>
      <SafeAreaView edges={["bottom"]} style={styles.downloadBar}>
        <Button
          mode="contained"
          icon="file-pdf-box"
          buttonColor={palette.green}
          textColor="#FFFFFF"
          loading={downloadingPdf}
          disabled={downloadingPdf || !request}
          onPress={downloadPdf}
          style={styles.downloadButton}
          contentStyle={styles.downloadContent}
        >
          {t("Download Kundali PDF")}
        </Button>
      </SafeAreaView>
    </SafeAreaView>
  );
}

async function savePdfToDownloads(fileName: string, fileBase64: string) {
  if (Platform.OS === "ios") {
    if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) {
      throw new Error("Unable to open PDF sharing. Please try again.");
    }
    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(fileUri, fileBase64, {
      encoding: FileSystem.EncodingType.Base64
    });
    await Sharing.shareAsync(fileUri, {
      mimeType: "application/pdf",
      UTI: "com.adobe.pdf"
    });
    return;
  }


  const initialUri = FileSystem.StorageAccessFramework.getUriForDirectoryInRoot("Download");
  const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri);
  if (!permissions.granted) throw new Error("Storage permission is required to download PDF.");

  const destinationUri = await FileSystem.StorageAccessFramework.createFileAsync(
    permissions.directoryUri,
    fileName,
    "application/pdf"
  );
  await FileSystem.StorageAccessFramework.writeAsStringAsync(destinationUri, fileBase64, {
    encoding: FileSystem.EncodingType.Base64
  });
}

function safeFileName(value: string) {
  return value.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "kundali";
}

function KundaliReportTab({ title, value, onNavigate }: { onNavigate: () => void; title: KundaliTab; value?: KundaliReportResponse }) {
  const styles = useStyles();
  const { t, language } = useTranslation();
  const reportValue = unwrapSingleSection(value);

  if (!value) return <EmptyState title={`No ${title} result`} description="Please create a Kundali first." />;
  if (title === "Dasha" || title === "Bala") {
    const hasSections = Object.keys(value).some(key => /(?:.+dasha|bala)$/i.test(key));
    const source = hasSections ? value : reportValue;
    return title === "Bala" ? <BalaReport value={source} /> : <DashaReport key={language} value={source} onNavigate={onNavigate} />;
  }
  if (title === "Jaimini") return <JaiminiReport value={reportValue} />;

  const singleChart = title === "Horoscope Charts" && Object.keys(value).length === 1 &&
    getImageFromRecord(Object.values(value)[0]);
  const sections =
    title === "Yogas"
      ? buildYogaSections(reportValue)
      : title === "Bhinnashtakvarga"
        ? buildBhinnashtakvargaSections(reportValue)
        : title === "KP"
          ? buildKpSections(reportValue)
          : title === "Horoscope Charts"
            ? buildHoroscopeChartSections(singleChart ? value : reportValue)
            : buildReportSections(reportValue, title);

  return (
    <>
      {sections.map((section, index) => (
        <View key={`${section.title}-${index}`} style={styles.card}>
          <Text style={styles.cardTitle}>{t(formatKey(section.title))}</Text>
          {section.imageRows?.map((row, imageIndex) => (
            <View key={`${row.label}-${imageIndex}`} style={styles.imageBlock}>
              {row.label !== section.title && <Text style={styles.valueLabel}>{formatKey(row.label)}</Text>}
              <RemoteImage value={row.image || ""} />
            </View>
          ))}
          {section.yogaRows ? <YogaTable rows={section.yogaRows} /> : null}
          {section.dataTable ? <DataTable columns={section.dataTable.columns} forceScroll={section.dataTable.forceScroll} rows={section.dataTable.rows} /> : null}
          {!section.yogaRows && !section.dataTable && section.rows.length ? <FlatReportTable rows={section.rows} /> : null}
        </View>
      ))}
    </>
  );
}

function JaiminiReport({ value }: { value: unknown }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const source = isRecord(value) && isRecord(value.jaimini) ? value.jaimini : value;
  const karakamshaChart = findNamedImage(source, ["karakamsha"]);
  const swamsaChart = findNamedImage(source, ["swamsa", "swamsha"]);
  const row = buildJaiminiTableRow(source);
  const hasTableValue = row.some((item) => item !== "-");

  if (!karakamshaChart && !swamsaChart && !hasTableValue) {
    return <EmptyState title="No Jaimini result" description="Please create a Kundali first." />;
  }

  return (
    <>
      {karakamshaChart ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("Karakamsha Chart")}</Text>
          <RemoteImage value={karakamshaChart} />
        </View>
      ) : null}

      {swamsaChart ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("Swamsa Chart")}</Text>
          <RemoteImage value={swamsaChart} />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("Jaimini Details")}</Text>
        <DataTable
          columns={["Atmakaraka", "Swamsha Sign No.", "Swamsha Sign", "Lagnamsha Sign No.", "Lagnamsha Sign"]}
          forceScroll
          rows={[row]}
        />
      </View>
    </>
  );
}

function InfoCard({ rows, title }: { rows: { label: string; value?: string | number }[]; title: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t(title)}</Text>
      {rows.map((row, index) => (
        <View key={`${row.label}-${index}`} style={styles.infoRow}>
          <Text style={styles.infoLabel}>{t(row.label)}</Text>
          <Text style={styles.infoValue} numberOfLines={2}>{row.value ?? "-"}</Text>
        </View>
      ))}
    </View>
  );
}

function PlanetaryPositions({ planets }: { planets: KundaliPlanet[] }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const columns = getPlanetColumns(planets);
  const tableWidth = getPlanetTableWidth(columns);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("Planetary Positions")}</Text>
      <ScrollView horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator>
        <View style={[styles.planetTable, { width: tableWidth }]}>
          <View style={styles.planetRow}>
            {columns.map((column, index) => (
              <Text
                key={`planet-head-${column}`}
                style={[
                  styles.planetCell,
                  styles.planetHeadCell,
                  { width: getPlanetColumnWidth(column) },
                  column === "name" && styles.planetNameCell,
                  index === columns.length - 1 && styles.lastCell
                ]}
              >
                {t(formatKey(column))}
              </Text>
            ))}
          </View>
          {planets.map((planet, index) => (
            <View key={`${planet.name || "planet"}-${index}`} style={styles.planetRow}>
              {columns.map((column, columnIndex) => (
                column === "name" ? (
                  <View key={`${planet.name || "planet"}-${column}`} style={[styles.planetCell, styles.planetNameCell, { width: getPlanetColumnWidth(column) }]}>
                    {planet.image ? <Image source={{ uri: planet.image }} style={styles.planetIcon} /> : null}
                    <Text style={styles.planetNameText} numberOfLines={1}>{planet.name_lan || planet.name || "-"}</Text>
                  </View>
                ) : (
                  <PlanetCell key={`${planet.name || "planet"}-${column}`} column={column} value={formatPlanetValue(planet, column)} last={columnIndex === columns.length - 1} />
                )
              ))}
            </View>
          ))}
          {!planets.length ? (
            <View style={styles.planetRow}>
              <Text style={[styles.planetCell, styles.lastCell, { width: tableWidth }]}>{t("No records found")}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function getPlanetColumns(planets: KundaliPlanet[]) {
  const preferred = [
    "name",
    "name_lan",
    "full_degree",
    "speed",
    "is_retro",
    "is_combusted",
    "longitude",
    "sign",
    "sign_no",
    "rashi_lord",
    "nakshatra",
    "nakshatra_pada",
    "nakshatra_no",
    "nakshatra_lord",
    "sub_lord",
    "awastha",
    "karakamsha",
    "house",
    "type",
    "lord_of"
  ];
  const responseKeys = Array.from(new Set(planets.flatMap((planet) => Object.keys(planet).filter((key) => key !== "image"))));
  const ordered = preferred.filter((key) => responseKeys.includes(key));
  const remaining = responseKeys.filter((key) => !ordered.includes(key));
  return ordered.length || remaining.length ? [...ordered, ...remaining] : ["name"];
}

function formatPlanetValue(planet: KundaliPlanet, column: string) {
  const value = (planet as Record<string, unknown>)[column];
  return stringifyValue(value) || "-";
}

function getPlanetColumnWidth(column: string) {
  if (column === "name") return 154;
  if (["full_degree", "speed", "longitude", "rashi_lord", "nakshatra", "nakshatra_lord", "sub_lord", "awastha", "karakamsha", "lord_of"].includes(column)) return 142;
  if (["is_retro", "is_combusted", "nakshatra_pada", "nakshatra_no", "sign_no"].includes(column)) return 116;
  return 108;
}

function getPlanetTableWidth(columns: string[]) {
  return columns.reduce((total, column) => total + getPlanetColumnWidth(column), 0);
}

function PlanetCell({ column, last = false, value }: { column: string; last?: boolean; value?: string | number }) {
  const styles = useStyles();
  return (
    <Text style={[styles.planetCell, { width: getPlanetColumnWidth(column) }, last && styles.lastCell]} numberOfLines={2}>
      {value ?? "-"}
    </Text>
  );
}

function BalaReport({ value }: { value: unknown }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const source = isRecord(value) && isRecord(value.dashas) ? value.dashas : value;
  const entries = isRecord(source) ? Object.entries(source) : [];
  const bhav = entries.find(([key]) => normalizeLookupKey(key) === "bhavbala")?.[1];
  const shad = entries.find(([key]) => ["shadbala", "shabdbala"].includes(normalizeLookupKey(key)))?.[1];
  const tables = isRecord(shad) ? Object.entries(shad).filter((entry): entry is [string, Record<string, unknown>] => isRecord(entry[1])) : [];
  if ((!isRecord(bhav) || !Object.values(bhav).some(isRecord)) && !tables.length) {
    return <EmptyState title={t("No Bala result")} description={t("No strength data is available for this Kundali.")} />;
  }

  return (
    <>
      {isRecord(bhav) ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("Bhav Bala")}</Text>
          <View style={styles.bhavGrid}>
            {Object.entries(bhav)
              .filter(([, item]) => isRecord(item))
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([house, item]) => (
                <BhavBalaCard key={house} house={house} value={item as Record<string, unknown>} />
              ))}
          </View>
        </View>
      ) : null}

      {tables.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("Shadbala")}</Text>
          {tables.map(([key, item]) => {
            const table = recordMapTable(item, "Planet");
            return (
              <View key={key}>
                <Text style={styles.valueLabel}>{t(formatKey(key))}</Text>
                <DataTable columns={table.columns} forceScroll rows={table.rows} />
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}

type DashaPeriod = {
  name: string;
  start: string;
  end: string;
  children: DashaPeriod[];
};

function buildDashaPeriods(source: Record<string, unknown>) {
  // The three reports can supply dates and children separately for the same planet.
  const roots: DashaPeriod[] = [];
  function merge(target: DashaPeriod[], periods: unknown, depth: number) {
    if (!isRecord(periods)) return;
    for (const [name, record] of Object.entries(periods)) {
      if (!isRecord(record)) continue;
      let period = target.find(item => item.name.trim().toLowerCase() === name.trim().toLowerCase());
      if (!period) {
        period = { name, start: "", end: "", children: [] };
        target.push(period);
      }
      period.start ||= stringifyValue(record.start_date || record.start_time);
      period.end ||= stringifyValue(record.end_date || record.end_time);
      if (depth === 0) merge(period.children, record.antar_dasha ?? record.antarDasha, 1);
      if (depth === 1) merge(period.children, record.pratyantar_dasha ?? record.pratyantarDasha, 2);
    }
  }
  for (const report of [source.mahaDasha, source.antarDasha, source.pratyantarDasha]) {
    if (isRecord(report)) merge(roots, report.maha_dasha ?? report.mahaDasha ?? report, 0);
  }
  return roots;
}

type DashaView = { maha?: string; antar?: string; all?: boolean };

function DashaReport({ value, onNavigate }: { value: unknown; onNavigate: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [history, setHistory] = useState<DashaView[]>([{}]);
  const source = isRecord(value) && isRecord(value.dashas) ? value.dashas : value;
  if (!isRecord(source)) return <EmptyState title="No Dasha result" description="Please create a Kundali first." />;
  const roots = buildDashaPeriods(source);
  const current = history[history.length - 1];
  const maha = roots.find(period => period.name === current.maha);
  const antar = maha?.children.find(period => period.name === current.antar);
  const active = antar ?? maha;
  const title = antar ? "Pratyantar Dasha" : maha ? "Antar Dasha" : "Maha Dasha";
  const parentLabel = (period: DashaPeriod, level: string) => `${t(formatKey(period.name))} ${t(level)}`;
  function open(next: DashaView) {
    setHistory(previous => [...previous, next]);
    onNavigate();
  }

  if (!roots.length && !isRecord(source.yoginiDasha)) {
    return <EmptyState title={t("No Dasha result")} description={t("Please create a Kundali first.")} />;
  }

  return (
    <>
      {roots.length > 0 && (
        <View style={styles.card}>
          <View style={styles.dashaNav}>
            {history.length > 1 && (
              <Button compact icon="arrow-left" onPress={() => {
                setHistory(previous => previous.length > 1 ? previous.slice(0, -1) : previous);
                onNavigate();
              }}>{t("Back")}</Button>
            )}
            {!current.all && roots.some(period => period.children.length) && (
              <Button compact icon="format-list-bulleted" onPress={() => open({ all: true })}>{t("Show all")}</Button>
            )}
          </View>
          <Text style={styles.cardTitle}>{t(title)}</Text>
          {maha && <Text style={styles.dashaCardTitle}>{parentLabel(maha, "Mahadasha")}</Text>}
          {antar && <Text style={styles.dashaCardTitle}>{parentLabel(antar, "Antar Dasha")}</Text>}
          {active && !!(active.start || active.end) && (
            <Text style={styles.dashaDate}>{[active.start, active.end].filter(Boolean).join(" – ")}</Text>
          )}
          <PeriodTable periods={active?.children ?? roots} onSelect={name =>
            open(maha ? { maha: maha.name, antar: name } : { maha: name })
          } />
        </View>
      )}
      {current.all && roots.map(parent => parent.children.length > 0 && (
        <View key={parent.name} style={styles.card}>
          <Text style={styles.cardTitle}>{parentLabel(parent, "Mahadasha")}</Text>
          <Text style={styles.dashaCardTitle}>{t("Antar Dasha")}</Text>
          <PeriodTable periods={parent.children} onSelect={name => open({ maha: parent.name, antar: name })} />
          {parent.children.some(child => child.children.length) && (
            <>
              <Text style={styles.dashaCardTitle}>{t("Pratyantar Dasha")}</Text>
              <DataTable columns={["Antar Dasha", "Pratyantar Dasha", "Start", "End"]} forceScroll
                rows={parent.children.flatMap(child => child.children.map(period => [
                  formatKey(child.name), formatKey(period.name), period.start, period.end
                ]))} />
            </>
          )}
        </View>
      ))}
      {!active && isRecord(source.yoginiDasha) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("Yogini Dasha")}</Text>
          <DataTable columns={["Dasha", "Start", "End", "Antar Dasha", "Antar End"]} forceScroll rows={yoginiDashaTable(source.yoginiDasha).rows} />
        </View>
      )}
    </>
  );
}

function PeriodTable({ periods, onSelect }: { periods: DashaPeriod[]; onSelect: (name: string) => void }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.miniDashaTable}>
      <View style={styles.dataRow}>
        {["Dasha", "Start", "End"].map(column => (
          <Text key={column} style={[styles.dataCell, styles.simpleDataCell, styles.dataHeadCell]}>{t(column)}</Text>
        ))}
      </View>
      {periods.map(period => {
        const label = t(formatKey(period.name));
        return (
          <View key={period.name} style={styles.dataRow}>
            {period.children.length ? (
              <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onSelect(period.name)}
                style={({ pressed }) => [styles.periodButton, pressed && styles.periodPressed]}>
                <Text style={styles.periodLink}>{label}</Text>
                <MaterialCommunityIcons name="chevron-right" size={16} color={dark ? night.green : "#11663C"} />
              </Pressable>
            ) : <Text style={[styles.dataCell, styles.simpleDataCell]}>{label}</Text>}
            <Text style={[styles.dataCell, styles.simpleDataCell]}>{period.start || "--"}</Text>
            <Text style={[styles.dataCell, styles.simpleDataCell]}>{period.end || "--"}</Text>
          </View>
        );
      })}
    </View>
  );
}

function BhavBalaCard({ house, value }: { house: string; value: Record<string, unknown> }) {
  const styles = useStyles();
  const rows: [string, unknown][] = [
    ["Bhavadhipati Bala", value.bhavadhipati_bala],
    ["Disha Bala", value.disha_bala],
    ["Drishti Bala", value.drishti_bala],
    ["House Lord", value.house_lord],
    ["House No", value.house_no || house],
    ["Rank", value.rank],
    ["Rupas", value.rupas],
    ["Sign Name", value.sign_name],
    ["Sign No", value.sign_no],
    ["Strength", value.strength],
    ["Total Pinda", value.total_pinda]
  ];

  return (
    <View style={styles.bhavCard}>
      <View style={styles.bhavHeader}>
        <Text style={styles.bhavTitle}>House {house}</Text>
        <Text style={styles.rankPill}>Rank {stringifyValue(value.rank) || "-"}</Text>
      </View>
      <View style={styles.bhavMetricGrid}>
        {rows.map(([label, item]) => (
          <View key={label} style={styles.bhavMetric}>
            <Text style={styles.bhavMetricLabel}>{label}</Text>
            <Text style={styles.bhavMetricValue}>{stringifyValue(item) || "-"}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

type FlatReportRow = {
  label: string;
  value: string;
  image?: string;
};

type ReportSection = {
  title: string;
  rows: FlatReportRow[];
  imageRows?: FlatReportRow[];
  yogaRows?: YogaReportRow[];
  dataTable?: {
    columns: string[];
    rows: string[][];
    forceScroll?: boolean;
  };
};

function FlatReportTable({ rows }: { rows: FlatReportRow[] }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const availableWidth = containerWidth || Math.max(1, width - spacing.lg * 4 - 2);
  if (!rows.length) return <Text style={styles.mutedInline}>No records found</Text>;

  const textRows = rows.filter((row) => !row.image);
  const imageRows = rows.filter((row) => row.image);
  const shouldScroll = textRows.some((row) => row.label.length > 22 || row.value.length > 80);
  const tableWidth = shouldScroll ? Math.max(720, availableWidth) : availableWidth;

  return (
    <>
      {imageRows.map((row, index) => (
        <View key={`${row.label}-image-${index}`} style={styles.imageBlock}>
          <Text style={styles.valueLabel}>{formatKey(row.label)}</Text>
          <RemoteImage value={row.image || ""} />
        </View>
      ))}

      {textRows.length ? (
        <ScrollView
          horizontal={shouldScroll}
          style={{ width: "100%" }}
          onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
          showsHorizontalScrollIndicator={shouldScroll}
        >
          <View style={[styles.table, { width: tableWidth }]}>
            <View style={styles.tableRow}>
              <Text style={[styles.tableKeyCell, styles.tableHeadCell, styles.tableHeadText]}>{formatKey("Details")}</Text>
              <View style={[styles.tableValueCell, styles.tableHeadCell]}>
                <Text style={styles.tableHeadText}>{formatKey("Value")}</Text>
              </View>
            </View>
            {textRows.map((row, index) => (
              <View key={`${row.label}-${index}`} style={styles.tableRow}>
                <Text style={styles.tableKeyCell}>{formatKey(row.label)}</Text>
                <View style={styles.tableValueCell}>
                  <Text style={styles.tableText}>{row.value || "-"}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : null}
    </>
  );
}

function YogaTable({ rows }: { rows: YogaReportRow[] }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const availableWidth = containerWidth || Math.max(1, width - spacing.lg * 4 - 2);
  const shouldScroll = rows.some((row) => row.content.length > 90 || row.yogaName.length > 24);
  const tableWidth = shouldScroll ? Math.max(860, availableWidth) : availableWidth;

  if (!rows.length) return <Text style={styles.mutedInline}>No records found</Text>;

  return (
    <ScrollView
          horizontal={shouldScroll}
          style={{ width: "100%" }}
          onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
          showsHorizontalScrollIndicator={shouldScroll}
        >
      <View style={[styles.table, { width: tableWidth }]}>
        <View style={styles.tableRow}>
          <Text style={[styles.yogaNameCell, styles.tableHeadCell, styles.tableHeadText]}>{formatKey("Yoga Name")}</Text>
          <Text style={[styles.yogaValidCell, styles.tableHeadCell, styles.tableHeadText]}>{formatKey("Valid")}</Text>
          <View style={[styles.yogaContentCell, styles.tableHeadCell]}>
            <Text style={styles.tableHeadText}>{formatKey("Content")}</Text>
          </View>
        </View>
        {rows.map((row, index) => (
          <View key={`${row.yogaName}-${index}`} style={styles.tableRow}>
            <Text style={styles.yogaNameCell}>{row.yogaName}</Text>
            <View style={styles.yogaValidCell}>
              <MaterialCommunityIcons
                name={isTruthyText(row.valid) ? "check-circle" : "close-circle"}
                size={18}
                color={isTruthyText(row.valid) ? "#1c8f46" : colors.danger}
              />
            </View>
            <View style={styles.yogaContentCell}>
              <Text style={styles.tableText}>{row.content || "-"}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function DataTable({ columns, forceScroll = false, rows }: { columns: string[]; forceScroll?: boolean; rows: string[][] }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const availableWidth = containerWidth || Math.max(1, width - spacing.lg * 4 - 2);
  const simpleDashaTable = isSimpleDashaColumns(columns);
  const shouldScroll = !simpleDashaTable && (forceScroll || columns.length > 4 || rows.some((row) => row.some((cell) => cell.length > 24)));
  const visibleWidth = availableWidth;
  const columnWidths = simpleDashaTable
    ? []
    : shouldScroll
      ? columns.map((column, index) => getRequiredColumnWidth(column, rows.map((row) => row[index] || "")))
      : columns.map(() => visibleWidth / Math.max(columns.length, 1));
  const naturalWidth = columnWidths.reduce((total, item) => total + item, 0);
  const tableWidth = shouldScroll ? Math.max(visibleWidth, naturalWidth) : visibleWidth;
  const fittedWidths = shouldScroll && naturalWidth > 0
    ? columnWidths.map((columnWidth) => columnWidth * tableWidth / naturalWidth)
    : columnWidths;

  if (!rows.length) return <Text style={styles.mutedInline}>No records found</Text>;

  return (
    <ScrollView
          horizontal={shouldScroll}
          style={{ width: "100%" }}
          onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
          showsHorizontalScrollIndicator={shouldScroll}
        >
      <View style={[styles.dataTable, { width: tableWidth }]}>
        <View style={styles.dataRow}>
          {columns.map((column, columnIndex) => (
            <Text key={`${column}-${columnIndex}`} style={[styles.dataCell, simpleDashaTable ? styles.simpleDataCell : { width: fittedWidths[columnIndex] }, styles.dataHeadCell]} >{formatKey(column)}</Text>
          ))}
        </View>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.dataRow}>
            {columns.map((column, columnIndex) => (
              <Text key={`${rowIndex}-${column}`} style={[styles.dataCell, simpleDashaTable ? styles.simpleDataCell : { width: fittedWidths[columnIndex] }]} >{row[columnIndex] || "-"}</Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

type YogaReportRow = {
  yogaName: string;
  valid: string;
  content: string;
};

function buildReportSections(value: unknown, fallbackTitle: string): ReportSection[] {
  if (!isRecord(value)) {
    return [{ title: fallbackTitle, rows: flattenReportRows(value) }];
  }

  const entries = Object.entries(value).filter(([, item]) => item !== null && item !== undefined && item !== "");
  if (!entries.length) return [{ title: fallbackTitle, rows: [] }];

  if (entries.every(([, item]) => !isSectionLike(item))) {
    return [{ title: fallbackTitle, rows: flattenReportRows(value) }];
  }

  if (isHouseMap(value)) {
    return entries.map(([key, item]) => ({
      title: `House ${key}`,
      rows: flattenReportRows(item)
    }));
  }

  return entries.flatMap(([key, item]) => {
    if (key === "svg") return [];
    if (key === "base64_image") return [{ title: fallbackTitle, rows: flattenReportRows(item, "Chart") }];
    if (isHouseMap(item)) {
      return Object.entries(item).map(([houseKey, houseValue]) => ({
        title: `${formatKey(key)} House ${houseKey}`,
        rows: flattenReportRows(houseValue)
      }));
    }
    return [{ title: key, rows: flattenReportRows(item) }];
  });
}

function buildYogaSections(value: unknown): ReportSection[] {
  return [{ title: "Yogas", rows: [], yogaRows: collectYogaRows(value) }];
}

function buildBhinnashtakvargaSections(value: unknown): ReportSection[] {
  const source = isRecord(value) && isRecord(value.ashtakvarga) ? value.ashtakvarga : value;
  const sections: ReportSection[] = [];

  if (isRecord(source) && isRecord(source.table)) {
    sections.push(...buildAshtakvargaPlanetTables(source.table, "Bhinnashtakvarga"));
  }

  if (isRecord(source) && isRecord(source.d40Chart) && isRecord(source.d40Chart.table)) {
    sections.push(...buildAshtakvargaPlanetTables(source.d40Chart.table, "D40"));
  }

  if (isRecord(source) && isRecord(source.chart)) {
    Object.entries(source.chart).forEach(([key, item]) => {
      const image = getImageFromRecord(item);
      if (image) sections.push({ title: `${formatKey(key)} Chart`, rows: [], imageRows: [{ label: `${key} Chart`, value: "", image }] });
    });
  }

  if (isRecord(source) && isRecord(source.d40Chart) && isRecord(source.d40Chart.chart)) {
    const image = getImageFromRecord(source.d40Chart.chart);
    if (image) sections.push({ title: "D40 Chart", rows: [], imageRows: [{ label: "D40 Chart", value: "", image }] });
  }

  return sections.length ? sections : buildReportSections(source, "Bhinnashtakvarga");
}

function buildAshtakvargaPlanetTables(value: Record<string, unknown>, prefix: string): ReportSection[] {
  const columns = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "POINTS", "PLANT NAME"];

  return Object.entries(value)
    .filter(([, item]) => isRecord(item))
    .map(([planetName, rowsValue]) => {
      const rows = Object.entries(rowsValue as Record<string, unknown>)
        .filter(([, item]) => isRecord(item))
        .map(([plantName, item]) => {
          const record = item as Record<string, unknown>;
          return [
            ...columns.slice(0, 12).map((column) => stringifyValue(record[column]) || "-"),
            stringifyValue(record.points ?? record.total) || "-",
            formatKey(plantName)
          ];
        });

      return {
        title: `${prefix} ${planetName}`,
        rows: [],
        dataTable: { columns, rows }
      };
    });
}

function buildKpSections(value: unknown): ReportSection[] {
  const source = isRecord(value) && isRecord(value.kp) ? value.kp : value;
  if (!isRecord(source)) return buildReportSections(source, "KP");

  const sections: ReportSection[] = [];

  Object.entries(source).forEach(([key, item]) => {
    if (!isRecord(item)) {
      sections.push({ title: key, rows: flattenReportRows(item) });
      return;
    }

    const images = getImageFromRecord(item);
    const imageRows = images ? [{ label: `${key} Chart`, value: "", image: images }] : undefined;
    const tableSource =
      Array.isArray(item.planets) ? item.planets :
      Array.isArray(item.table_data) ? item.table_data :
      isRecord(item.table_data) ? Object.values(item.table_data) :
      isRecord(item.significator_table) ? significatorRows(item.significator_table) :
      isRecord(item.column) ? Object.values(item.column) :
      null;

    if (Array.isArray(tableSource) && tableSource.length) {
      sections.push({
        title: key,
        rows: [],
        imageRows,
        dataTable: recordsToDataTable(tableSource)
      });
      return;
    }

    sections.push({
      title: key,
      rows: flattenReportRows(item).filter((row) => !row.image),
      imageRows
    });
  });

  return sections;
}

function buildHoroscopeChartSections(value: unknown): ReportSection[] {
  const source = isRecord(value) && isRecord(value.horoscopeCharts) ? value.horoscopeCharts : value;
  if (!isRecord(source)) return buildReportSections(source, "Horoscope Charts");

  return Object.entries(source)
    .sort(([a], [b]) => (getChartNumber(a) ?? Number.MAX_SAFE_INTEGER) - (getChartNumber(b) ?? Number.MAX_SAFE_INTEGER))
    .map(([key, item]) => {
      const chartNumber = getChartNumber(key);
      const name = formatKey(key).replace(/\s*chart$/i, "").trim();
      const title = chartNumber ? `D${chartNumber} Chart` : `${name || "Horoscope"} Chart`;
      const image = getImageFromRecord(item);
      const details = isRecord(item) && isRecord(item.data) ? chartDataRows(item.data) : [];
      return {
        title,
        rows: [],
        imageRows: image ? [{ label: title, value: "", image }] : undefined,
        dataTable: details.length
          ? { columns: ["House", "Sign No.", "Planets"], rows: details, forceScroll: true }
          : image ? undefined : recordsToDataTable([item])
      };
    });
}

function buildJaiminiTableRow(value: unknown) {
  return [
    findFieldValue(value, ["atmakaraka", "atmakarak", "atma karaka", "atma karak"]),
    findFieldValue(value, ["swamsha sign no", "swamsa sign no", "swamsha sign number", "swamsa sign number", "swamsha sign_no", "swamsa sign_no"]),
    findFieldValue(value, ["swamsha sign", "swamsa sign", "swamsha rashi", "swamsa rashi"]),
    findFieldValue(value, ["lagnamsha sign no", "lagnamsa sign no", "lagnamsha sign number", "lagnamsa sign number", "lagnamsha sign_no", "lagnamsa sign_no"]),
    findFieldValue(value, ["lagnamsha sign", "lagnamsa sign", "lagnamsha rashi", "lagnamsa rashi"])
  ];
}

function findNamedImage(value: unknown, nameParts: string[]) {
  const image = findNestedValue(value, (key, item) => {
    const normalizedKey = normalizeLookupKey(key);
    const matchesName = nameParts.some((part) => normalizedKey.includes(normalizeLookupKey(part)));
    if (!matchesName) return false;
    if (typeof item === "string") return isImageValue(item, key);
    return Boolean(getImageFromRecord(item));
  });

  if (typeof image === "string") return image;
  return getImageFromRecord(image);
}

function findFieldValue(value: unknown, aliases: string[]) {
  const normalizedAliases = aliases.map(normalizeLookupKey);
  const found = findNestedValue(value, (key, item) => {
    if (item === null || item === undefined || item === "") return false;
    const normalizedKey = normalizeLookupKey(key);
    return normalizedAliases.includes(normalizedKey);
  });
  return stringifyValue(found) || "-";
}

function findNestedValue(value: unknown, predicate: (key: string, item: unknown) => boolean, depth = 0): unknown {
  if (!isRecord(value) || depth > 7) return undefined;

  for (const [key, item] of Object.entries(value)) {
    if (predicate(key, item)) return item;
  }

  for (const item of Object.values(value)) {
    if (isRecord(item)) {
      const found = findNestedValue(item, predicate, depth + 1);
      if (found !== undefined) return found;
    }
    if (Array.isArray(item)) {
      for (const child of item) {
        const found = findNestedValue(child, predicate, depth + 1);
        if (found !== undefined) return found;
      }
    }
  }

  return undefined;
}

function normalizeLookupKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function collectYogaRows(value: unknown): YogaReportRow[] {
  if (Array.isArray(value)) return value.flatMap((item) => collectYogaRows(item));
  if (!isRecord(value)) return [];

  return Object.entries(value).flatMap(([key, item]) => {
    if (!isRecord(item)) return [];

    if ("name" in item || "is_valid" in item || "content" in item) {
      return [{
        yogaName: stringifyValue(item.name) || formatKey(key),
        valid: stringifyValue(item.is_valid) || "-",
        content: stringifyContent(item.content)
      }];
    }

    return collectYogaRows(item);
  });
}

function isSectionLike(value: unknown) {
  if (Array.isArray(value)) return value.some((item) => isRecord(item) || Array.isArray(item));
  return isRecord(value);
}

function isHouseMap(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return keys.length > 1 && keys.every((key) => /^(?:[1-9]|1[0-2])$/.test(key));
}

function getImageFromRecord(value: unknown) {
  if (!isRecord(value)) return "";
  if (Platform.OS === "ios" && typeof value.svg === "string" && value.svg.trim()) return value.svg;
  if (typeof value.base64_image === "string") return value.base64_image;
  if (typeof value.svg === "string") return value.svg;
  return "";
}

function chartDataRows(value: Record<string, unknown>) {
  return Object.entries(value)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([house, item]) => {
      const record = isRecord(item) ? item : {};
      const planets = Array.isArray(record.planet)
        ? record.planet.map((planet) => isRecord(planet) ? stringifyValue(planet.name || planet.symbol) : stringifyValue(planet)).filter(Boolean).join(", ")
        : "-";
      return [house, stringifyValue(record.sign_no) || "-", planets || "-"];
    });
}

function recordsToDataTable(values: unknown[]) {
  const records = values.filter(isRecord);
  const columns = Array.from(new Set(records.flatMap((record) => Object.keys(record).filter((key) => key !== "svg" && key !== "base64_image" && key !== "data"))));
  const rows = records.map((record) => columns.map((column) => stringifyTableCell(record[column])));
  return { columns, rows };
}

function recordMapTable(value: Record<string, unknown>, label = "Name") {
  const childRecords = Object.values(value).filter(isRecord);
  if (!childRecords.length) {
    return {
      columns: [label, "Value"],
      rows: Object.entries(value).map(([key, item]) => [formatKey(key), stringifyTableCell(item)])
    };
  }

  const columns = [label, ...Array.from(new Set(childRecords.flatMap((record) => Object.keys(record))))];
  const rows = Object.entries(value)
    .filter(([, item]) => isRecord(item))
    .map(([key, item]) => [formatKey(key), ...columns.slice(1).map((column) => stringifyTableCell((item as Record<string, unknown>)[column]))]);

  return { columns, rows };
}

function yoginiDashaTable(value: Record<string, unknown>) {
  const items = Array.isArray(value.maha_dasha) ? value.maha_dasha : [];
  const rows = items.filter(isRecord).flatMap((item) => {
    const base = [stringifyValue(item.dasha), stringifyValue(item.start_date), stringifyValue(item.end_date)];
    if (!isRecord(item.antar_dasha)) return [base];
    return Object.entries(item.antar_dasha).map(([antarName, end]) => [...base, formatKey(antarName), stringifyValue(end)]);
  });

  return { columns: ["Dasha", "Start", "End", "Antar Dasha", "Antar End"], rows };
}

function significatorRows(value: Record<string, unknown>) {
  return Object.entries(value).map(([planet, item]) => ({ planet, ...(isRecord(item) ? item : {}) }));
}

function stringifyTableCell(value: unknown): string {
  if (isRecord(value) && isRecord(value.house_cusp)) {
    return [value.house_cusp.sign, value.house_cusp.degree].map(stringifyValue).filter(Boolean).join(" ");
  }
  return stringifyContent(value);
}

function isTruthyText(value: string) {
  return /^(true|yes|valid|1)$/i.test(value.trim());
}

function isSimpleDashaColumns(columns: string[]) {
  const normalized = columns.map((column) => column.toLowerCase().replace(/\s+/g, ""));
  return (
    normalized.length === 3 &&
    /^(maha)?dasha$/.test(normalized[0]) &&
    /^start(date)?$/.test(normalized[1]) &&
    /^end(date)?$/.test(normalized[2])
  );
}

function getRequiredColumnWidth(column: string, values: string[]) {
  const header = formatKey(column);
  const longest = [header, ...values].reduce((max, item) => Math.max(max, String(item || "").length), 0);
  const key = column.toLowerCase().replace(/\s+/g, "");

  if (/^(start|end|startdate|enddate|date)$/.test(key)) return 112;
  if (/^(house|sign|signno|points|rank|valid|cusp|name)$/.test(key)) return 78;
  if (/dasha|planet|lord|nakshatra|plantname/.test(key)) return Math.min(144, Math.max(104, longest * 7 + 24));
  if (longest <= 8) return 72;
  if (longest <= 16) return 104;
  if (longest <= 28) return 136;
  return 184;
}

function stringifyContent(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(stringifyContent).filter((item) => item && item !== "-").join(", ");
  if (!isRecord(value)) return String(value);

  return Object.entries(value)
    .map(([key, item]) => {
      const content = stringifyContent(item);
      return content && content !== "-" ? `${formatKey(key)}: ${content}` : "";
    })
    .filter(Boolean)
    .join(" | ");
}

function stringifyValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return stringifyContent(value);
}

function flattenReportRows(value: unknown, prefix = ""): FlatReportRow[] {
  if (value === null || value === undefined || value === "") return [];

  if (typeof value === "string") {
    return isImageValue(value, prefix)
      ? [{ label: prefix || "Chart", value: "", image: value }]
      : [{ label: prefix || "Value", value }];
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return [{ label: prefix || "Value", value: String(value) }];
  }

  if (Array.isArray(value)) {
    if (!value.length) return [];
    if (value.every((item) => !isRecord(item) && !Array.isArray(item))) {
      return [{ label: prefix || "Value", value: value.map(String).join(", ") }];
    }
    return value.flatMap((item, index) => flattenReportRows(item, joinLabel(prefix, String(index + 1))));
  }

  if (!isRecord(value)) return [{ label: prefix || "Value", value: String(value) }];

  const preferSvg = Platform.OS === "ios" && typeof value.svg === "string" && Boolean(value.svg.trim());
  const hasBase64Image = typeof value.base64_image === "string";
  return Object.entries(value).flatMap(([key, item]) => {
    if (item === null || item === undefined || item === "") return [];
    if (key === "svg" && hasBase64Image && !preferSvg) return [];
    if (key === "base64_image" && preferSvg) return [];
    if (key === "base64_image") return flattenReportRows(item, joinLabel(prefix, "Chart"));
    return flattenReportRows(item, joinLabel(prefix, key));
  });
}
function RemoteImage({ value }: { value: string }) {
  const styles = useStyles();
  const uri = normalizeImageUri(value);
  const svg = getChartSvg(value);
  const [failedValue, setFailedValue] = useState<string | null>(null);
  const [chartSize, setChartSize] = useState(0);
  const onError = () => setFailedValue(value);
  if (failedValue === value) return <View style={[styles.reportImage, { justifyContent: "center", alignItems: "center" }]}>
    <Text style={styles.mutedInline}>Unable to display chart.</Text>
  </View>;
  if (Platform.OS === "ios" && svg) {
    return <View style={styles.reportImage} onLayout={(event) => setChartSize(event.nativeEvent.layout.width)}>
      {chartSize > 0 ? <SvgCss xml={prepareChartSvg(svg)} width={chartSize} height={chartSize} preserveAspectRatio="xMidYMid meet" onError={onError} /> : null}
    </View>;
  }
  if (Platform.OS === "ios" && /\.svg(?:[?#]|$)/i.test(uri)) {
    return <View style={styles.reportImage}>
      <SvgCssUri uri={uri} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" onError={onError} />
    </View>;
  }
  return <Image source={{ uri }} style={styles.reportImage} contentFit="contain" onError={onError} />;
}

function unwrapSingleSection(value: unknown) {
  if (!isRecord(value)) return value;
  const keys = Object.keys(value);
  if (keys.length === 1 && isRecord(value[keys[0]])) return value[keys[0]];
  return value;
}

function isImageValue(value: string, label?: string) {
  const clean = value.trim();
  const labelText = String(label || "").toLowerCase();
  return (
    getChartSvg(clean) !== null ||
    clean.startsWith("data:image/") ||
    /\.(svg|png|jpe?g|webp)(\?|#|$)/i.test(clean) ||
    (/^https?:\/\//i.test(clean) && /(svg|chart|image|img|kundali|horoscope)/i.test(labelText))
  );
}

function normalizeImageUri(value: string) {
  const clean = value.trim();
  const svg = getChartSvg(clean);
  if (svg) return toSvgDataUri(svg);
  return clean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function joinLabel(prefix: string, key: string) {
  return prefix ? `${prefix} ${key}` : key;
}

function getChartNumber(value: string) {
  const match = value.match(/d[\s_-]*(\d+)/i);
  return match ? Number(match[1]) : undefined;
}

function toSvgDataUri(svgText: string) {
  return `data:image/svg+xml;base64,${base64EncodeUtf8(svgText)}`;
}

function base64EncodeUtf8(value: string) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = encodeUtf8(value);
  let output = "";

  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    output += chars[first >> 2];
    output += chars[((first & 3) << 4) | ((second ?? 0) >> 4)];
    output += second === undefined ? "=" : chars[((second & 15) << 2) | ((third ?? 0) >> 6)];
    output += third === undefined ? "=" : chars[third & 63];
  }

  return output;
}

function encodeUtf8(value: string) {
  const bytes: number[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      const next = value.charCodeAt(++index);
      const point = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
      bytes.push(0xf0 | (point >> 18), 0x80 | ((point >> 12) & 0x3f), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    }
  }
  return bytes;
}

function formatKey(value: string) {
  const clean = value.trim();
  if (/^d[\s_-]*\d+/i.test(clean)) return clean.replace(/[\s_-]+/g, "").replace(/chart$/i, " Chart").toUpperCase();

  return clean
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function buildBasicAstroRows(details?: KundaliBasicAstroDetails, request?: ReturnType<typeof useKundaliStore.getState>["request"]) {
  return [
    { label: "Name", value: details?.full_name || request?.fullName },
    { label: "Date of Birth", value: formatDate(details, request) },
    { label: "Time of Birth", value: formatTime(details, request) },
    { label: "Gender", value: details?.gender || request?.gender },
    { label: "Place of Birth", value: details?.place || request?.place },
    { label: "Latitude", value: details?.latitude || request?.latitude },
    { label: "Longitude", value: details?.longitude || request?.longitude },
    { label: "Timezone", value: details?.timezone ? `GMT +${details.timezone}` : request?.timeZone },
    { label: "Sunrise", value: details?.sunrise },
    { label: "Sunset", value: details?.sunset },
    { label: "Tithi", value: details?.tithi },
    { label: "Paksha", value: details?.paksha },
    { label: "Paya", value: [details?.paya?.type, details?.paya?.result].filter(Boolean).join(" - ") || undefined },
    { label: "Sunsign", value: details?.sunsign },
    { label: "Moonsign", value: details?.moonsign },
    { label: "Rashi Akshar", value: details?.rashi_akshar },
    { label: "Chandramasa", value: details?.chandramasa },
    { label: "Tatva", value: details?.tatva },
    { label: "Prahar", value: details?.prahar },
    { label: "Nakshatra", value: details?.nakshatra },
    { label: "Vaar", value: details?.vaar },
    { label: "Varna", value: details?.varna },
    { label: "Vashya", value: details?.vashya },
    { label: "Yoni", value: details?.yoni },
    { label: "Gana", value: details?.gana },
    { label: "Nadi", value: details?.nadi },
    { label: "Yoga", value: details?.yoga },
    { label: "Karana", value: details?.karana },
    { label: "Ayanamsha", value: details?.ayanamsha },
    { label: "Yunja", value: details?.yunja }
  ];
}

function formatBirthLine(details?: KundaliBasicAstroDetails, request?: ReturnType<typeof useKundaliStore.getState>["request"]) {
  return [formatDate(details, request), formatTime(details, request), details?.place || request?.place].filter(Boolean).join(" · ") || "-";
}

function formatDate(details?: KundaliBasicAstroDetails, request?: ReturnType<typeof useKundaliStore.getState>["request"]) {
  const day = details?.day || request?.day;
  const month = details?.month || request?.month;
  const year = details?.year || request?.year;
  return [day, month, year].filter(Boolean).join("-");
}

function formatTime(details?: KundaliBasicAstroDetails, request?: ReturnType<typeof useKundaliStore.getState>["request"]) {
  const hour = details?.hour || request?.hour;
  const minute = details?.minute || request?.min;
  return [hour, minute].filter(Boolean).join(":");
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[1] },
  content: { gap: spacing.md, paddingTop: spacing.sm },
  bannerWrap: { marginHorizontal: spacing.lg },
  tabsSticky: { backgroundColor: dark ? night.background[0] : palette.background[1], zIndex: 20 },
  tabs: { paddingHorizontal: spacing.lg, paddingVertical: 6, alignItems: "center", gap: spacing.sm },
  tab: { minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.raised : palette.card, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg },
  tabActive: { borderColor: dark ? night.border : "#FFAD3B", backgroundColor: dark ? night.raised : "#FFAD3B" },
  tabText: { color: dark ? night.muted : colors.cocoa, fontWeight: "600" },
  tabTextActive: { color: dark ? night.ink : palette.ink, fontWeight: "700" },
  card: { marginHorizontal: spacing.lg, borderRadius: 22, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, backgroundColor: dark ? night.raised : palette.card, padding: spacing.lg, gap: spacing.sm },
  cardTitle: { color: dark ? night.gold : "#621D16", fontSize: 18, lineHeight: 24, fontWeight: "700", marginBottom: spacing.xs },
  imageBlock: { gap: spacing.sm },
  valueLabel: { color: dark ? night.muted : colors.cocoa, fontSize: 12, lineHeight: 16, fontWeight: "900" },
  infoRow: { minHeight: 40, borderBottomWidth: 1, borderBottomColor: dark ? night.border : colors.border, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  infoLabel: { flex: 1, color: dark ? night.muted : colors.cocoa, fontSize: 12, lineHeight: 14, fontWeight: "600" },
  infoValue: { flex: 1.2, color: dark ? night.ink : colors.ink, fontSize: 13, lineHeight: 18, fontWeight: "800", textAlign: "right" },
  table: { borderWidth: 1, borderColor: dark ? night.border : colors.border, borderRadius: 8, overflow: "hidden", backgroundColor: dark ? night.surface : "#fff" },
  tableRow: { minHeight: 38, flexDirection: "row", borderBottomWidth: 1, borderBottomColor: dark ? night.border : colors.border },
  tableKeyCell: { flex: 0.8, backgroundColor: dark ? night.surface : "#FFF0CA", borderRightWidth: 1, borderRightColor: dark ? night.border : colors.border, color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "900", textAlignVertical: "center", padding: spacing.sm },
  tableValueCell: { flex: 1.4, minWidth: 0, justifyContent: "center", padding: spacing.sm },
  tableText: { color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 18, fontWeight: "600" },
  tableHeadCell: { backgroundColor: dark ? night.raised : "#FFE4A3", borderRightWidth: 1, borderRightColor: dark ? night.border : colors.border },
  tableHeadText: { color: dark ? night.gold : "#621D16", fontSize: 12, lineHeight: 16, fontWeight: "900", textAlignVertical: "center" },
  yogaNameCell: { flex: 0.9, borderRightWidth: 1, borderRightColor: dark ? night.border : colors.border, color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "900", textAlignVertical: "center", padding: spacing.sm },
  yogaValidCell: { flex: 0.45, borderRightWidth: 1, borderRightColor: dark ? night.border : colors.border, color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "800", textAlign: "center", textAlignVertical: "center", padding: spacing.sm },
  yogaContentCell: { flex: 1.65, minWidth: 0, justifyContent: "center", padding: spacing.sm },
  dataTable: { borderWidth: 1, borderColor: dark ? night.border : colors.border, borderRadius: 8, overflow: "hidden", backgroundColor: dark ? night.surface : "#fff" },
  dataRow: { minHeight: 38, flexDirection: "row", borderBottomWidth: 1, borderBottomColor: dark ? night.border : colors.border },
  dataCell: { width: 112, borderRightWidth: 1, borderRightColor: dark ? night.border : colors.border, color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "700", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 6, paddingVertical: 6 },
  simpleDataCell: { flex: 1, width: undefined },
  dataHeadCell: { backgroundColor: dark ? night.raised : "#FFE4A3", color: dark ? night.gold : "#621D16", fontWeight: "900" },
  bhavGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  bhavCard: { flexGrow: 1, flexShrink: 1, flexBasis: 290, minWidth: 0, borderRadius: 16, borderWidth: 1, borderColor: dark ? night.border : "#eadf8b", backgroundColor: dark ? night.surface : "#fffef8", padding: spacing.md, gap: spacing.md },
  bhavHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  bhavTitle: { color: dark ? night.ink : colors.ink, fontSize: 15, lineHeight: 20, fontWeight: "900" },
  rankPill: { minWidth: 64, borderRadius: 16, backgroundColor: dark ? night.surface : "#ffffb8", color: dark ? night.ink : "#9a7a00", fontSize: 12, lineHeight: 18, fontWeight: "900", textAlign: "center", paddingHorizontal: spacing.sm, paddingVertical: 3 },
  bhavMetricGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  bhavMetric: { width: "31%", minWidth: 96, minHeight: 74, borderRadius: 8, borderWidth: 1, borderColor: dark ? night.border : "#eadf8b", backgroundColor: dark ? night.surface : "#fff", padding: spacing.sm, justifyContent: "center", gap: 5 },
  bhavMetricLabel: { color: dark ? night.gold : "#8a6b00", fontSize: 12, lineHeight: 13, fontWeight: "600" },
  bhavMetricValue: { color: dark ? night.ink : colors.ink, fontSize: 14, lineHeight: 18, fontWeight: "900" },
  dashaNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  periodButton: { flex: 1, minHeight: 44, paddingHorizontal: 6, borderRightWidth: 1, borderRightColor: dark ? night.border : colors.border, flexDirection: "row", justifyContent: "center", alignItems: "center", backgroundColor: dark ? night.raised : "#F1FAF3" },
  periodPressed: { backgroundColor: dark ? night.positive : "#D8F1DF" },
  periodLink: { flexShrink: 1, fontSize: 13, fontWeight: "500", color: dark ? night.green : "#11663C", textAlign: "center" },
  dashaCardTitle: { color: dark ? night.ink : colors.ink, fontSize: 15, lineHeight: 20, fontWeight: "900" },
  dashaDate: { color: dark ? night.muted : colors.cocoa, fontSize: 12, lineHeight: 16, fontWeight: "800" },
  miniDashaTable: { borderWidth: 1, borderColor: dark ? night.border : colors.border, borderRadius: 8, overflow: "hidden", backgroundColor: dark ? night.surface : "#fff" },
  planetTable: { width: 720, borderTopWidth: 1, borderLeftWidth: 1, borderColor: dark ? night.border : colors.border },
  planetRow: { minHeight: 40, flexDirection: "row" },
  planetCell: { width: 108, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : colors.border, color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "700", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 6, paddingVertical: 6 },
  planetHeadCell: { backgroundColor: dark ? night.raised : "#FFE4A3", color: dark ? night.gold : "#621D16", fontWeight: "900" },
  planetNameCell: { width: 150, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  planetIcon: { width: 22, height: 22, borderRadius: 11 },
  planetNameText: { color: dark ? night.ink : colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "800" },
  lastCell: { borderRightWidth: 0 },
  reportImage: { width: "100%", aspectRatio: 1, borderRadius: 8, backgroundColor: dark ? night.surface : "#fff" },
  muted: { marginHorizontal: spacing.lg, color: dark ? night.muted : colors.cocoa },
  mutedInline: { color: dark ? night.muted : colors.cocoa },
  errorText: { marginHorizontal: spacing.lg, color: dark ? night.danger : colors.danger, fontWeight: "700" },
  downloadBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    backgroundColor: dark ? night.surface : colors.surface,
    borderTopWidth: 1,
    borderTopColor: dark ? night.border : colors.border
  },
  downloadButton: { borderRadius: 15, marginBottom: spacing.sm },
  downloadContent: { minHeight: 52 }
}));
