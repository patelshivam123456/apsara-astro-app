import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Text } from "react-native-paper";

import { AstrologerBottomNav } from "@/components/AstrologerNavigation";
import { LanguageSelector } from "@/components/LanguageSelector";
import { NumerologyCalculationTabs } from "@/components/Numerology/CalculationTabs";
import { buildFullNumerologyExportSections } from "@/components/Numerology/FullNumerologyExport";
import { NumerologyExportButton, NumerologyExportSection } from "@/components/Numerology/NumerologyExport";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { useTranslation } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  DashaMahadashaItem,
  getCurrentVedicGrid,
  getDashaCalculation,
  getNumberRelationships,
  getPratyantarDasha,
  getVedicGrid,
  NumberRelationshipItem,
  PratyantarDashaItem,
  VedicGridResponse,
  CurrentVedicGridResponse
} from "@/services/numerology.service";
import { translateUniqueTexts } from "@/services/translation.service";

import { GridIntro, NumberSummaryGrid } from "@/components/Numerology/Lushu-grid/Common";
import { DashaChart } from "@/components/Numerology/Vedic-grid/DashaChart";
import { LoShuGrid } from "@/components/Numerology/Lushu-grid/LoShuGrid";
import { PratyantarDashaChart } from "@/components/Numerology/Vedic-grid/PratyantarDashaChart";
import { RelationTable } from "@/components/Numerology/Lushu-grid/RelationTable";
import { useStyles } from "@/components/Numerology/Lushu-grid/styles";
import { findRelationship, getRelationStatus, localizeDigitsInText } from "@/components/Numerology/Lushu-grid/utils";

type CurrentVedicDashaNumbers = {
  maha?: number;
  antar?: number;
  pratyantar?: number;
};

export function VedicGridScreen() {
  const styles = useStyles();
  const vedicStyles = useVedicStyles();
  const { language, t } = useTranslation();
  const params = useLocalSearchParams<{
    fullName?: string;
    dob?: string;
    gender?: string;
    mobileNumber?: string;
    personBFullName?: string;
    personBDob?: string;
    personBGender?: string;
  }>();
  const fullName = String(params.fullName || "");
  const dob = String(params.dob || "");
  const gender = String(params.gender || "Male");
  const mobileNumber = String(params.mobileNumber || "");
  const personBFullName = String(params.personBFullName || "");
  const personBDob = String(params.personBDob || "");
  const personBGender = String(params.personBGender || "Female");
  const payload = useMemo(() => ({ dob, fullName, gender }), [dob, fullName, gender]);
  const [vedicGrid, setVedicGrid] = useState<VedicGridResponse | null>(null);
  const [currentVedicData, setCurrentVedicData] = useState<CurrentVedicGridResponse | null>(null);
  const [relationships, setRelationships] = useState<NumberRelationshipItem[]>([]);
  const [currentDashaNumbers, setCurrentDashaNumbers] = useState<CurrentVedicDashaNumbers>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const currentVedicGrid = currentVedicData?.currentVedicGrid;

  const [refreshVersion, setRefreshVersion] = useState(0);
  const pageRefresh = usePageRefresh({ busy: loading, onRefresh: () => setRefreshVersion(value => value + 1) });

  useEffect(() => {
    let mounted = true;

    async function loadVedicGrid() {
      try {
        setLoading(true);
        setError(null);
        setVedicGrid(null);
        setCurrentVedicData(null);
        setRelationships([]);
        setCurrentDashaNumbers({});
        const response = await getVedicGrid(payload, language);
        if (!mounted) return;
        setVedicGrid(response);
        const currentResponse = await getCurrentVedicGrid(payload, language);
        if (!mounted) return;
        setCurrentVedicData(currentResponse);
        setCurrentDashaNumbers({
          maha: currentResponse.currentDashaAndAntardashaNumber?.mahadashaNumber,
          antar: currentResponse.currentDashaAndAntardashaNumber?.antardashaNumber,
          pratyantar: currentResponse.currentPratyantarDashaNumber
        });
        const personalityNo = Number(response.driverNumber);
        const destinyNo = Number(response.destinyNumber);
        const relationshipRows = Number.isFinite(personalityNo) && Number.isFinite(destinyNo)
          ? await getNumberRelationships(personalityNo, destinyNo, language)
          : [];
        if (mounted) setRelationships(relationshipRows);
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err, "Unable to load vedic grid"));
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadVedicGrid();
    return () => {
      mounted = false;
    };
  }, [refreshVersion, language, payload]);

  if (loading) return <LoadingState label="Loading vedic grid" />;
  if (error && !vedicGrid) return (
    <ScrollView {...pageRefresh}>
      <ErrorState message={error} onRetry={() => router.replace("/astrologer/numerology")} />
    </ScrollView>
  );

  return (
    <SafeAreaView style={[styles.safe, vedicStyles.screenBackground]}>
      <View style={styles.header}>
        <Button mode="text" icon="arrow-left" compact onPress={() => router.back()}>{t("Back")}</Button>
        <Text variant="headlineSmall" style={styles.headerTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{t("Numerology")}</Text>
        <LanguageSelector />
      </View>
      <ScrollView {...pageRefresh}
        style={[styles.scroll, vedicStyles.screenBackground]}
        contentContainerStyle={[styles.resultContent, vedicStyles.contentBackground]}
        stickyHeaderIndices={[0]}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
      >
        <NumerologyCalculationTabs
          active="vedic-grid"
          fullName={fullName}
          dob={dob}
          gender={gender}
          mobileNumber={mobileNumber}
          personBFullName={personBFullName}
          personBDob={personBDob}
          personBGender={personBGender}
        />
        <GridIntro
          title={t("Master Vedic Grid")}
          
        />
        <LoShuGrid grid={vedicGrid?.grid} />
        <GridIntro
          title={t("Current Vedic Grid")}
        />
        <LoShuGrid grid={currentVedicGrid} large showEmptyDash={false} />
        <CurrentDashaSummary values={currentDashaNumbers} />
        <NumberSummaryGrid
          rows={[
            [
              { label: t("Personality Number"), value: vedicGrid?.driverNumber, note: t("Inner Nature") },
              { label: t("Destiny Number"), value: vedicGrid?.destinyNumber, note: t("Life Path") },
              { label: t("Kua Number"), value: vedicGrid?.kuaNumber, note: t("Personal Energy") }
            ],
            [
              { label: t("Name Number"), value: vedicGrid?.nameNumber, note: t("Compound") },
              { label: t("Running Age"), value: vedicGrid?.runningAge, note: t("Years") },
              { label: t("Zodiac"), value: vedicGrid?.zodiacNumber, note: vedicGrid?.zodiacSign || t("Zodiac Sign") }
            ]
          ]}
        />
        <RelationTable relationships={relationships} personalityNo={vedicGrid?.driverNumber} destinyNo={vedicGrid?.destinyNumber} />
        <VedicYogTable data={vedicGrid} />
        <VedicYogTable data={null} title="Yog Present in Current Vedic Grid" currentYogs={currentVedicData?.currentVedicGridYogaList} />
        <DashaChart dateOfBirth={vedicGrid?.dob || dob} />
        <PratyantarDashaChart key={`pratyantar-${language}`} dateOfBirth={vedicGrid?.dob || dob} />
        {error ? <Text style={styles.validation}>{error}</Text> : null}
      </ScrollView>
      <NumerologyExportButton
        serverPdfPayload={payload}
        blink
        fixed
        title={`${t("Numerology Report")} - ${fullName}`}
        fileName={`numerology-report-${fullName}`}
        sections={() => buildFullNumerologyExportSections({ dob, fullName, gender, language, t })}
      />
      <AstrologerBottomNav active="home" respectSafeArea />
    </SafeAreaView>
  );
}

const useVedicStyles = createAppStyles((dark) => StyleSheet.create({
  screenBackground: { backgroundColor: dark ? night.surface : "#ffffc9" },
  contentBackground: { backgroundColor: dark ? night.surface : "#ffffc9" },
  yogPanel: { borderWidth: 1, borderColor: dark ? night.border : "#222", borderRadius: 3, backgroundColor: dark ? night.raised : "#f5ff45", overflow: "hidden" },
  yogTitle: { backgroundColor: dark ? night.positive : "#d6ff45", borderBottomWidth: 1, borderBottomColor: dark ? night.border : "#222", color: dark ? night.ink : "#0a4b00", fontSize: 13, lineHeight: 17, fontWeight: "900", textAlign: "center", paddingHorizontal: 8, paddingVertical: 6 },
  yogRow: { minHeight: 34, flexDirection: "row", backgroundColor: dark ? night.surface : "#fbff63" },
  yogHeadCell: { borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#222", color: dark ? night.ink : "#000", fontSize: 12, lineHeight: 15, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 5 },
  yogCell: { borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#222", color: dark ? night.ink : "#000", fontSize: 12, lineHeight: 15, fontWeight: "800", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 6 },
  yogImpactCell: { flex: 2.6, backgroundColor: dark ? night.surface : "#fffff6", fontSize: 10, lineHeight: 13, fontWeight: "600", textAlign: "left" },
  yogNumberCell: { flex: 0.85 },
  yogCurrentDetails: { color: dark ? night.ink : "#2b7545", fontSize: 10, lineHeight: 16, fontWeight: "700", textAlign: "center" },
  yogCurrentNumber: { color: dark ? night.ink : "#e6533c", fontWeight: "800" },
  yogCurrentType: { color: dark ? night.ink : "#52645a", fontSize: 9, lineHeight: 15, fontWeight: "500" },
  yogLastCell: { borderRightWidth: 0 },
  currentDashaTable: { width: "100%", borderWidth: 1, borderColor: dark ? night.border : "#222", backgroundColor: dark ? night.surface : "#fffff6", overflow: "hidden" },
  currentDashaRow: { minHeight: 34, flexDirection: "row", backgroundColor: dark ? night.surface : "#fbff63" },
  currentDashaLabel: { flex: 1.7, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#222", color: dark ? night.ink : "#000", fontSize: 13, lineHeight: 16, fontWeight: "900", textAlign: "left", textAlignVertical: "center", paddingHorizontal: 8, paddingVertical: 6 },
  currentDashaValue: { flex: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#222", color: dark ? night.ink : "#000", fontSize: 14, lineHeight: 18, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 8, paddingVertical: 6 },
  currentDashaLastCell: { borderBottomWidth: 0 }
}));

function CurrentDashaSummary({ values }: { values: CurrentVedicDashaNumbers }) {
  const vedicStyles = useVedicStyles();
  const { language, t } = useTranslation();
  const rows = [
    { label: t("Maha Dasha"), value: values.maha ?? "-" },
    { label: t("Antar Dasha"), value: values.antar ?? "-" },
    { label: t("Pratyantar Dasha"), value: values.pratyantar ?? "-" }
  ];

  return (
    <View style={vedicStyles.currentDashaTable}>
      {rows.map((row, index) => {
        const last = index === rows.length - 1;
        return (
          <View key={row.label} style={vedicStyles.currentDashaRow}>
            <Text style={[vedicStyles.currentDashaLabel, last && vedicStyles.currentDashaLastCell]}>{row.label}</Text>
            <Text style={[vedicStyles.currentDashaValue, last && vedicStyles.currentDashaLastCell]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {localizeDigitsInText(row.value, language)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

type VedicYogRow = {
  yog: string | number;
  impact: string;
  absentNumber?: string | number;
  yogaType?: string;
};

function VedicYogTable({
  data,
  title = "Yog Present in Master Vedic Grid",
  currentYogs
}: {
  data: VedicGridResponse | null;
  title?: string;
  currentYogs?: CurrentVedicGridResponse["currentVedicGridYogaList"];
}) {
  const vedicStyles = useVedicStyles();
  const { language, t } = useTranslation();
  const rows = useMemo(() => currentYogs
    ? currentYogs.map((item) => ({
        yog: item.numberPresent || item.id || "-",
        absentNumber: item.numberAbsent || "",
        yogaType: item.yogaType || "-",
        impact: item.prediction || ""
      }))
    : getVedicYogRows(data), [currentYogs, data]);
  if (!rows.length) return null;

  return (
    <View style={vedicStyles.yogPanel}>
      <Text style={vedicStyles.yogTitle}>{t(title)}</Text>
      <View style={vedicStyles.yogRow}>
        <Text style={[vedicStyles.yogHeadCell, vedicStyles.yogNumberCell]}>{t("Yog")}</Text>
        <Text style={[vedicStyles.yogHeadCell, vedicStyles.yogImpactCell, vedicStyles.yogLastCell]}>{t("Probable Impact")}</Text>
      </View>
      {rows.map((row, index) => (
        <View key={`${row.yog}-${index}`} style={vedicStyles.yogRow}>
          <Text style={[vedicStyles.yogCell, vedicStyles.yogNumberCell]}>
            {currentYogs ? (
              <Text style={vedicStyles.yogCurrentDetails}>
                {t("Present No.")} <Text style={vedicStyles.yogCurrentNumber}>{localizeDigitsInText(row.yog || "-", language)}</Text>{"\n"}
                {String(row.absentNumber || "").trim() ? <>
                  {t("Absent No.")} <Text style={vedicStyles.yogCurrentNumber}>{localizeDigitsInText(row.absentNumber || "-", language)}</Text>{"\n"}
                </> : null}
                <Text style={vedicStyles.yogCurrentType}>{row.yogaType || "-"}</Text>
              </Text>
            ) : localizeDigitsInText(row.yog || "-", language)}
          </Text>
          <Text style={[vedicStyles.yogCell, vedicStyles.yogImpactCell, vedicStyles.yogLastCell]}>
            {row.impact || "-"}
          </Text>
        </View>
      ))}
    </View>
  );
}

function getVedicYogRows(data: VedicGridResponse | null): VedicYogRow[] {
  const source =
    data?.yogPresentInCurrentVedicGrid ||
    data?.yogPresentInCurrentGrid ||
    data?.yogPredictions ||
    getPredictionLikeValue(data, ["grid", "counts", "missingNumbers", "repeatedNumbers", "challengePinnacleSoulNameNoPredictions"]);

  return normalizeRecordRows(source)
    .map((item) => ({
      yog: getVedicYogNumber(item) ?? "-",
      impact: String(
        item.probableImpact ??
          item.impact ??
          item.prediction ??
          item.predictionText ??
          item.properties ??
          item.description ??
          item.meaning ??
          item.interpretation ??
          item.result ??
          item.effect ??
          item.effects ??
          item.text ??
          ""
      )
    }))
    .filter((row) => row.impact.trim() || String(row.yog).trim() !== "-");
}

function normalizeRecordRows(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => normalizeRecordRows(item));
  }
  if (!value || typeof value !== "object") return [];

  const record = value as Record<string, unknown>;
  if (hasPredictionText(record)) return [record];

  return Object.entries(record).flatMap<Record<string, unknown>>(([key, nested]) => {
    if (Array.isArray(nested) || (nested && typeof nested === "object")) {
      return normalizeRecordRows(nested).map((item) => ({ ...item, name: getTextValue(item.name) ?? key }));
    }
    return [{ yog: key, probableImpact: nested }];
  });
}

function getVedicYogNumber(item: Record<string, unknown>) {
  return (
    getTextValue(
      item.yog ??
        item.yoga ??
        item.numberPresent ??
        item.yogNumber ??
        item.yogaNumber ??
        item.yogNo ??
        item.yogaNo ??
        item.yogValue ??
        item.yogaValue ??
        item.yogPresent ??
        item.yogaPresent ??
        item.presentYog ??
        item.presentYoga ??
        item.yogCombination ??
        item.yogaCombination ??
        item.yogNumberCombination ??
        item.yogaNumberCombination ??
        item.yogCode ??
        item.yogaCode ??
        item.yogDigits ??
        item.yogaDigits ??
        item.digits ??
        item.digit ??
        item.combination ??
        item.combinationKey ??
        item.combinationNumber ??
        item.combinationNo ??
        item.numberCombination ??
        item.gridCombination ??
        item.numbers ??
        item.number ??
        item.numberValue ??
        item.no ??
        item.value ??
        item.name ??
        item.title
    ) ?? getTrailingNumber(item.name ?? item.title ?? item.label)
  );
}

function getPredictionLikeValue(value: unknown, ignoredKeys: string[]) {
  if (!value || typeof value !== "object") return undefined;
  return Object.entries(value as Record<string, unknown>).find(([key, nested]) => {
    if (ignoredKeys.includes(key)) return false;
    return normalizeRecordRows(nested).some(hasPredictionText);
  })?.[1];
}

function hasPredictionText(record: Record<string, unknown>) {
  return [
    "probableImpact",
    "impact",
    "prediction",
    "predictionText",
    "properties",
    "description",
    "meaning",
    "interpretation",
    "result",
    "effect",
    "effects",
    "text"
  ].some((key) => String(record[key] || "").trim());
}

function getTextValue(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}

function getTrailingNumber(value: unknown): string | undefined {
  return String(value || "").match(/\d+/g)?.at(-1);
}

export async function buildVedicExportSections({
  dob,
  fullName,
  gender,
  language,
  relationships,
  t,
  vedicGrid
}: {
  dob: string;
  fullName: string;
  gender: string;
  language: ReturnType<typeof useTranslation>["language"];
  relationships: NumberRelationshipItem[];
  t: ReturnType<typeof useTranslation>["t"];
  vedicGrid: VedicGridResponse | null;
}): Promise<NumerologyExportSection[]> {
  const reportDob = vedicGrid?.dob || dob;
  const personalityNumber = Number(vedicGrid?.driverNumber);
  const destinyNumber = Number(vedicGrid?.destinyNumber);
  const relationStatus = getRelationStatus(relationships, personalityNumber, destinyNumber);
  const yogRows = getVedicYogRows(vedicGrid);
  const relationRows = [
    { label: "Personality", number: personalityNumber, relationship: findRelationship(relationships, personalityNumber) },
    { label: "Destiny", number: destinyNumber, relationship: findRelationship(relationships, destinyNumber) }
  ];
  const [dashaRows, pratyantarRows] = await Promise.all([
    fetchDashaExportRows(language, reportDob),
    fetchPratyantarExportRows(language, reportDob)
  ]);
  const translationMap = await translateUniqueTexts([
    "Master Vedic Grid",
    "Vedic number placement showing core numbers, zodiac influence, and active grid energy.",
    "Person Details",
    "Full Name",
    "Date of Birth",
    "Gender",
    "Male",
    "Female",
    "Other",
    "Top Row",
    "Middle Row",
    "Bottom Row",
    "Numbers",
    "Personality Number",
    "Destiny Number",
    "Kua Number",
    "Name Number",
    "Running Age",
    "Zodiac",
    "Zodiac Sign",
    "Inner Nature",
    "Life Path",
    "Personal Energy",
    "Compound",
    "Years",
    "Relationships",
    "Number",
    "Friend",
    "Enemy",
    "Neutral",
    "Personality",
    "Destiny",
    "Relation in Personality & Destiny Number",
    "Unknown",
    "Mahadasha & Antardasha Chart",
    "From",
    "To",
    "Maha Dasha",
    "Antar Dasha",
    "Pratyantar Dasha Chart",
    "Pratyantar Dasha",
    "Yog Present in Current Vedic Grid",
    "Yog",
    "Probable Impact",
    relationStatus,
    ...yogRows.map((row) => row.impact),
    ...(vedicGrid?.zodiacSign ? [vedicGrid.zodiacSign] : [])
  ], language);
  const tx = (text: string) => translationMap.get(text) || t(text);

  return [
    {
      title: tx("Master Vedic Grid"),
      variant: "intro",
      rows: [[tx("Vedic number placement showing core numbers, zodiac influence, and active grid energy.")]]
    },
    {
      title: tx("Person Details"),
      rows: [
        [tx("Full Name"), tx("Date of Birth"), tx("Gender")],
        [fullName, localizeDigitsInText(dob, language), tx(gender)]
      ]
    },
    {
      title: tx("Master Vedic Grid"),
      variant: "loShuGrid",
      rows: [
        [tx("Top Row"), ...(vedicGrid?.grid?.topRow || []).map((value) => localizeDigitsInText(value, language))],
        [tx("Middle Row"), ...(vedicGrid?.grid?.middleRow || []).map((value) => localizeDigitsInText(value, language))],
        [tx("Bottom Row"), ...(vedicGrid?.grid?.bottomRow || []).map((value) => localizeDigitsInText(value, language))]
      ]
    },
    {
      title: tx("Numbers"),
      variant: "summary",
      rows: [
        [tx("Personality Number"), localizeDigitsInText(vedicGrid?.driverNumber ?? "-", language), tx("Inner Nature")],
        [tx("Destiny Number"), localizeDigitsInText(vedicGrid?.destinyNumber ?? "-", language), tx("Life Path")],
        [tx("Kua Number"), localizeDigitsInText(vedicGrid?.kuaNumber ?? "-", language), tx("Personal Energy")],
        [tx("Name Number"), localizeDigitsInText(vedicGrid?.nameNumber ?? "-", language), tx("Compound")],
        [tx("Running Age"), localizeDigitsInText(vedicGrid?.runningAge ?? "-", language), tx("Years")],
        [tx("Zodiac"), localizeDigitsInText(vedicGrid?.zodiacNumber ?? "-", language), vedicGrid?.zodiacSign ? tx(vedicGrid.zodiacSign) : tx("Zodiac Sign")]
      ]
    },
    {
      title: tx("Relationships"),
      rows: [
        [tx("Number"), tx("Friend"), tx("Enemy"), tx("Neutral")],
        ...relationRows.map(({ label, number, relationship }) => [
          `${tx(label)} ${localizeDigitsInText(Number.isFinite(number) ? number : "-", language)}`,
          localizeDigitsInText(relationship?.friendNumbers || "-", language),
          localizeDigitsInText(relationship?.enemyNumbers || "-", language),
          localizeDigitsInText(relationship?.neutralNumbers || "-", language)
        ]),
        [
          tx("Relation in Personality & Destiny Number"),
          `${localizeDigitsInText(`${vedicGrid?.driverNumber ?? "-"}:${vedicGrid?.destinyNumber ?? "-"}`, language)} = ${tx(relationStatus)}`,
          "",
          ""
        ]
      ]
    },
    ...(yogRows.length
      ? [{
          title: tx("Yog Present in Current Vedic Grid"),
          rows: [
            [tx("Yog"), tx("Probable Impact")],
            ...yogRows.map((row) => [
              localizeDigitsInText(row.yog, language),
              tx(row.impact)
            ])
          ]
        }]
      : []),
    {
      title: tx("Mahadasha & Antardasha Chart"),
      layout: "wide",
      rows: [
        [tx("From"), tx("To"), tx("Maha Dasha"), tx("Antar Dasha")],
        ...dashaRows.map((row) => [
          localizeDigitsInText(compactDate(row.fromDate), language),
          localizeDigitsInText(compactDate(row.toDate), language),
          localizeDigitsInText(row.mahadashaNumber ?? "-", language),
          localizeDigitsInText(row.antardashaNumber ?? "-", language)
        ])
      ]
    },
    {
      title: tx("Pratyantar Dasha Chart"),
      layout: "wide",
      rows: [
        [tx("From"), tx("To"), tx("Pratyantar Dasha")],
        ...pratyantarRows.map((row) => [
          localizeDigitsInText(compactDate(row.fromDate, true), language),
          localizeDigitsInText(compactDate(row.toDate, true), language),
          localizeDigitsInText(row.pratyantarDashaNumber ?? "-", language)
        ])
      ]
    }
  ];
}

type DashaExportRow = {
  fromDate: string;
  toDate: string;
  mahadashaNumber?: number;
  antardashaNumber?: number;
  startTimestamp: number;
  endTimestamp: number;
};

type PratyantarExportRow = {
  fromDate: string;
  toDate: string;
  pratyantarDashaNumber?: number;
  startTimestamp: number;
  endTimestamp: number;
};

const maxDashaToDate = new Date(2060, 11, 31);
const pratyantarDefaultYears = 10;

async function fetchDashaExportRows(language: ReturnType<typeof useTranslation>["language"], dateOfBirth?: string) {
  const dobDate = normalizeDate(dateOfBirth);
  if (!dobDate) return [];
  const response = await getDashaCalculation(formatDisplayDate(dobDate), formatDisplayDate(dobDate), formatDisplayDate(maxDashaToDate), language);
  return flattenDashaRows(response.mahadashas || [], dobDate, maxDashaToDate);
}

async function fetchPratyantarExportRows(language: ReturnType<typeof useTranslation>["language"], dateOfBirth?: string) {
  const dobDate = normalizeDate(dateOfBirth);
  if (!dobDate) return [];
  const fromDates: Date[] = [];
  let fromDate = dobDate;

  while (compareDates(fromDate, maxDashaToDate) <= 0) {
    fromDates.push(fromDate);
    fromDate = addYears(fromDate, pratyantarDefaultYears);
  }

  const responses = await Promise.all(
    fromDates.map((date) => getPratyantarDasha(formatDisplayDate(dobDate), formatDisplayDate(date), pratyantarDefaultYears, language))
  );

  return mergePratyantarRows(
    responses
      .flat()
      .map(mapPratyantarRow)
      .filter((row) => row.fromDate || row.toDate)
      .filter((row) => Number.isFinite(row.startTimestamp) && Number.isFinite(row.endTimestamp))
      .filter((row) => row.startTimestamp <= maxDashaToDate.getTime() && row.endTimestamp >= dobDate.getTime())
  );
}

function flattenDashaRows(mahadashas: DashaMahadashaItem[] = [], selectedFromDate: Date, selectedToDate: Date) {
  const rows = mahadashas.flatMap((mahadasha, mahaIndex) =>
    (mahadasha.antardashas || []).map((antardasha, antarIndex) => {
      const fromDate = normalizeApiDate(antardasha.startDate);
      const toDate = normalizeApiDate(antardasha.endDate);
      const startDate = parseDisplayDate(fromDate);
      const endDate = parseDisplayDate(toDate);
      return {
        fromDate,
        toDate,
        mahadashaNumber: antardasha.mahadashaNumber ?? mahadasha.mahadashaNumber,
        antardashaNumber: antardasha.antardashaNumber,
        startTimestamp: startDate?.getTime() ?? NaN,
        endTimestamp: endDate?.getTime() ?? NaN,
        id: `${mahaIndex}-${antarIndex}-${fromDate}-${toDate}`
      };
    })
  );

  const unique = new Map<string, DashaExportRow>();
  rows
    .filter((row) => Number.isFinite(row.startTimestamp) && Number.isFinite(row.endTimestamp))
    .filter((row) => row.startTimestamp <= selectedToDate.getTime() && row.endTimestamp >= selectedFromDate.getTime())
    .sort((a, b) => a.startTimestamp - b.startTimestamp)
    .forEach((row) => {
      const key = `${row.fromDate}-${row.toDate}-${row.mahadashaNumber}-${row.antardashaNumber}`;
      if (!unique.has(key)) unique.set(key, row);
    });

  return Array.from(unique.values());
}

function mapPratyantarRow(item: PratyantarDashaItem, index: number): PratyantarExportRow {
  const fromDate = normalizeApiDate(item.effectiveStartDate || item.birthdayDate);
  const toDate = normalizeApiDate(item.effectiveEndDate || item.birthdayDate);
  const startDate = parseDisplayDate(fromDate);
  const endDate = parseDisplayDate(toDate);
  return {
    fromDate,
    toDate,
    pratyantarDashaNumber: item.pratyantarDashaNumber,
    startTimestamp: startDate?.getTime() ?? NaN,
    endTimestamp: endDate?.getTime() ?? NaN
  };
}

function mergePratyantarRows(nextRows: PratyantarExportRow[]) {
  const unique = new Map<string, PratyantarExportRow>();
  nextRows
    .sort((a, b) => a.startTimestamp - b.startTimestamp)
    .forEach((row) => {
      const key = `${row.fromDate}-${row.toDate}-${row.pratyantarDashaNumber ?? "-"}`;
      if (!unique.has(key)) unique.set(key, row);
    });

  return Array.from(unique.values());
}

function normalizeDate(value?: string) {
  const display = parseDisplayDate(value);
  if (display) return display;
  const isoMatch = value?.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!isoMatch) return null;
  const [, year, month, day] = isoMatch;
  return parseDisplayDate(`${day}-${month}-${year}`);
}

function normalizeApiDate(value?: string) {
  const parsed = normalizeDate(value);
  return parsed ? formatDisplayDate(parsed) : value || "";
}

function parseDisplayDate(value?: string) {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return null;
  return stripTime(date);
}

function formatDisplayDate(date: Date) {
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

function compactDate(value: string, shortYear = false) {
  const parsed = parseDisplayDate(value);
  if (!parsed) return value;
  const year = shortYear ? String(parsed.getFullYear()).slice(-2) : String(parsed.getFullYear());
  return `${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${year}`;
}

function compareDates(a: Date, b: Date) {
  return stripTime(a).getTime() - stripTime(b).getTime();
}

function addYears(date: Date, years: number) {
  return new Date(date.getFullYear() + years, date.getMonth(), date.getDate());
}

function stripTime(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}
