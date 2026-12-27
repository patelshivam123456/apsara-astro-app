import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { Fragment, useEffect, useMemo, useState } from "react";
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
import { GridIntro } from "@/components/Numerology/Lushu-grid/Common";
import { localizeDigitsInText } from "@/components/Numerology/Lushu-grid/utils";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  getPythagoreanGrid,
  getPythagoreanNameTable,
  NumerologyPredictionItem,
  PythagoreanGridResponse,
  PythagoreanNameTable,
  PythagoreanNameTableResponse
} from "@/services/numerology.service";
import { translateUniqueTexts } from "@/services/translation.service";

export function PythagorasGridScreen() {
  const styles = useStyles();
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
  const [pythagorasGrid, setPythagorasGrid] = useState<PythagoreanGridResponse | null>(null);
  const [nameTable, setNameTable] = useState<PythagoreanNameTableResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refreshVersion, setRefreshVersion] = useState(0);
  const pageRefresh = usePageRefresh({ busy: loading, onRefresh: () => setRefreshVersion(value => value + 1) });

  useEffect(() => {
    let mounted = true;

    async function loadPythagorasGrid() {
      try {
        setLoading(true);
        setError(null);
        setPythagorasGrid(null);
        setNameTable(null);
        const [gridResponse, nameTableResponse] = await Promise.all([
          getPythagoreanGrid(payload, language),
          getPythagoreanNameTable(fullName, 90, language)
        ]);
        if (mounted) {
          setPythagorasGrid(gridResponse);
          setNameTable(nameTableResponse);
        }
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err, "Unable to load Pythagoras grid"));
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadPythagorasGrid();
    return () => {
      mounted = false;
    };
  }, [refreshVersion, fullName, language, payload]);

  if (loading) return <LoadingState label="Loading Pythagoras grid" />;
  if (error && !pythagorasGrid) return (
    <ScrollView {...pageRefresh}>
      <ErrorState message={error} onRetry={() => router.replace("/astrologer/numerology")} />
    </ScrollView>
  );

  const challengeNumber = pythagorasGrid?.challengeNumber;
  const pinnacleNumber = pythagorasGrid?.pinnacleNumber;
  const soulNumber = pythagorasGrid?.soulNumber;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Button mode="text" icon="arrow-left" compact labelStyle={styles.headerButtonLabel} onPress={() => router.back()}>{t("Back")}</Button>
        <Text variant="headlineSmall" style={styles.headerTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{t("Numerology")}</Text>
        <LanguageSelector />
      </View>
      <ScrollView {...pageRefresh} style={styles.scroll} contentContainerStyle={styles.content} stickyHeaderIndices={[0]} showsVerticalScrollIndicator={false}>
        <NumerologyCalculationTabs
          active="pythagoras-grid"
          fullName={fullName}
          dob={dob}
          gender={gender}
          mobileNumber={mobileNumber}
          personBFullName={personBFullName}
          personBDob={personBDob}
          personBGender={personBGender}
        />
        <GridIntro
          title={t("Pythagoras Grid")}
          // description={t("Pythagorean number placement arranged as a Lu Shu style grid for repeated and missing number analysis.")}
        />
        <PythagorasGrid grid={pythagorasGrid?.grid} />
        <StatRow
          items={[
            { label: t("Personality Number"), value: pythagorasGrid?.driverNumber, note: t("Inner Nature") },
            { label: t("Destiny Number"), value: pythagorasGrid?.destinyNumber, note: t("Life Path") }
          ]}
          emphasized
        />
        <CountRow counts={pythagorasGrid?.counts} />
        <MissingRepeatedPanel
          missingNumbers={pythagorasGrid?.missingNumbers}
          repeatedNumbers={pythagorasGrid?.repeatedNumbers}
        />
        {/* <SoulNumberCard name={fullName} soulNumber={soulNumber} /> */}
        <ChallengePinnacleTable
          challengeNumber={challengeNumber}
          pinnacleNumber={pinnacleNumber}
          runningAge={pythagorasGrid?.runningAge}
        />
        <PythagorasPredictionCards name={fullName} pythagorasGrid={pythagorasGrid} soulNumber={soulNumber} />
        <Text style={styles.nameTableSectionHeading}>{t("Name Table")}</Text>
        <NameValueTable table={nameTable?.firstNameTable} />
        <NameValueTable table={nameTable?.lastNameTable} />
        <YearSequenceSeries sequence={nameTable?.runningYearSequence} />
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

function PythagorasGrid({ grid }: { grid?: PythagoreanGridResponse["grid"] }) {
  const styles = useStyles();
  const { language } = useTranslation();
  const rows = [grid?.topRow, grid?.middleRow, grid?.bottomRow].map((row) => row || ["", "", ""]);

  return (
    <View style={styles.pythagorasGrid}>
      {rows.flatMap((row, rowIndex) =>
        row.map((value, columnIndex) => {
          const empty = !String(value || "").trim();
          return (
          <View key={`${rowIndex}-${columnIndex}`} style={[styles.gridCell, empty && styles.gridCellEmpty]}>
            <Text style={[styles.gridText, empty && styles.gridTextEmpty]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.58}>
              {localizeDigitsInText(value || "-", language)}
            </Text>
          </View>
          );
        })
      )}
    </View>
  );
}

function StatRow({ items, emphasized = false }: { items: { label: string; value?: string | number; note?: string }[]; emphasized?: boolean }) {
  const styles = useStyles();
  const { language } = useTranslation();

  return (
    <View style={styles.statPanel}>
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 ? <View style={styles.statDivider} /> : null}
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, emphasized && styles.statLabelEmphasis]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.58}>{item.label}</Text>
            <Text style={[styles.statValue, emphasized && styles.statValueEmphasis]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
              {localizeDigitsInText(item.value ?? "-", language)}
            </Text>
            {item.note ? <Text style={styles.statNote} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>{item.note}</Text> : null}
          </View>
        </Fragment>
      ))}
    </View>
  );
}

function MissingRepeatedPanel({
  missingNumbers,
  repeatedNumbers
}: {
  missingNumbers?: number[];
  repeatedNumbers?: number[];
}) {
  const styles = useStyles();
  const { language, t } = useTranslation();

  return (
    <View style={styles.missingRepeatedPanel}>
      <View style={styles.missingRepeatedRow}>
        <View style={styles.missingRepeatedCell}>
          <Text style={styles.missingRepeatedLabel}>{t("Missing Numbers")}</Text>
          <View style={styles.missingRepeatedValueDivider} />
          <Text style={styles.missingRepeatedValue}>
            {localizeDigitsInText(formatNumberList(missingNumbers), language)}
          </Text>
        </View>
        <View style={styles.missingRepeatedDivider} />
        <View style={styles.missingRepeatedCell}>
          <Text style={styles.missingRepeatedLabel}>{t("Repeated Numbers")}</Text>
          <View style={styles.missingRepeatedValueDivider} />
          <Text style={styles.missingRepeatedValue}>
            {localizeDigitsInText(formatNumberList(repeatedNumbers), language)}
          </Text>
        </View>
      </View>
    </View>
  );
}

function SoulNumberCard({ name, soulNumber }: { name: string; soulNumber?: number }) {
  const styles = useStyles();
  const { language, t } = useTranslation();

  return (
    <View style={styles.soulCard}>
      <View style={styles.soulRow}>
        <Text style={styles.soulLabel}>{t("Name")}</Text>
        <Text style={styles.soulName} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {name || "-"}
        </Text>
      </View>
      <View style={styles.soulRow}>
        <Text style={styles.soulLabel}>{t("Soul Number")}</Text>
        <Text style={styles.soulValue}>{localizeDigitsInText(soulNumber ?? "-", language)}</Text>
      </View>
    </View>
  );
}

function ChallengePinnacleTable({
  challengeNumber,
  pinnacleNumber,
  runningAge
}: {
  challengeNumber?: PythagoreanGridResponse["challengeNumber"];
  pinnacleNumber?: PythagoreanGridResponse["pinnacleNumber"];
  runningAge?: number;
}) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  const rows = [
    {
      order: t("First"),
      pinnacle: pinnacleNumber?.firstPinnacleNumber,
      challenge: challengeNumber?.firstChallengeNumber ?? challengeNumber?.challengeOne,
      period: pinnacleNumber?.firstPinnacleTimePeriod ?? pinnacleNumber?.firstChallengeTimePeriod ?? challengeNumber?.firstChallengeTimePeriod
    },
    {
      order: t("Second"),
      pinnacle: pinnacleNumber?.secondPinnacleNumber,
      challenge: challengeNumber?.secondChallengeNumber ?? challengeNumber?.challengeTwo,
      period: pinnacleNumber?.secondPinnacleTimePeriod ?? pinnacleNumber?.secondChallengeTimePeriod ?? challengeNumber?.secondChallengeTimePeriod
    },
    {
      order: t("Third"),
      pinnacle: pinnacleNumber?.thirdPinnacleNumber,
      challenge: challengeNumber?.thirdChallengeNumber ?? challengeNumber?.challengeThree,
      period: pinnacleNumber?.thirdPinnacleTimePeriod ?? pinnacleNumber?.thirdChallengeTimePeriod ?? challengeNumber?.thirdChallengeTimePeriod
    },
    {
      order: t("Forth"),
      pinnacle: pinnacleNumber?.fourthPinnacleNumber,
      challenge: challengeNumber?.fourthChallengeNumber ?? challengeNumber?.challengeFour,
      period: pinnacleNumber?.fourthPinnacleTimePeriod ?? pinnacleNumber?.fourthChallengeTimePeriod ?? challengeNumber?.fourthChallengeTimePeriod
    }
  ];

  return (
    <View style={styles.challengeBlock}>
      <View style={styles.challengeTable}>
        <View style={styles.challengeRow}>
          <Text style={[styles.challengeHeadCell, styles.orderCell]}>{t("Order")}</Text>
          <Text style={styles.challengeHeadCell}>{t("Pinnacle Number")}</Text>
          <Text style={styles.challengeHeadCell}>{t("Challenge Number")}</Text>
          <Text style={styles.challengeHeadCell}>{t("Period (Year)")}</Text>
        </View>
        {rows.map((row) => (
          <View key={row.order} style={styles.challengeRow}>
            <Text style={[styles.challengeCell, styles.orderCell, styles.challengeOrderCell]}>{row.order}</Text>
            <Text style={styles.challengeNumberCell}>{localizeDigitsInText(row.pinnacle ?? "-", language)}</Text>
            <Text style={styles.challengeNumberCell}>{localizeDigitsInText(row.challenge ?? "-", language)}</Text>
            <Text style={styles.challengePeriodCell}>{localizeDigitsInText(row.period || "-", language)}</Text>
          </View>
        ))}
      </View>
      <View style={styles.challengeSummary}>
        <View style={styles.challengeFooterRow}>
          <Text style={styles.challengeFooterLabel}>{t("Running Age")}</Text>
          <Text style={styles.challengeFooterValue}>{localizeDigitsInText(runningAge ?? "-", language)}</Text>
        </View>
        <View style={styles.challengeFooterRow}>
          <Text style={styles.challengeFooterLabel}>{t("Pinnacle Number")}</Text>
          <Text style={styles.challengeFooterValue}>{localizeDigitsInText(getPinnacleSummaryValue(pinnacleNumber), language)}</Text>
        </View>
      </View>
    </View>
  );
}

function getPinnacleSummaryValue(pinnacleNumber?: PythagoreanGridResponse["pinnacleNumber"]) {
  const summary = pinnacleNumber as
    | (PythagoreanGridResponse["pinnacleNumber"] & {
        pinnacleNumber?: string | number;
        pinnacleNo?: string | number;
        finalPinnacleNumber?: string | number;
      })
    | undefined;

  return (
    summary?.pinnacleNumber ??
    summary?.pinnacleNo ??
    summary?.finalPinnacleNumber ??
    summary?.fourthPinnacleNumber ??
    "-"
  );
}

function PythagorasPredictionCards({
  name,
  pythagorasGrid,
  soulNumber
}: {
  name: string;
  pythagorasGrid: PythagoreanGridResponse | null;
  soulNumber?: number;
}) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  const rows = useMemo(() => getPythagorasPredictionItems(pythagorasGrid), [pythagorasGrid]);
  if (!rows.length) return null;

  return (
    <>
      {rows.map((row, index) => {
        const title = formatPredictionTitle(row, index);
        const number = getDisplayPredictionNumber(row, title, pythagorasGrid);
        const properties = getPredictionProperties(row);
        const showNameNumberHeading = title.toLowerCase().includes("name number");

        return (
          <Fragment key={`${title}-${index}`}>
            {showNameNumberHeading ? <Text style={styles.nameNumberSectionHeading}>{t("Name Number")}</Text> : null}
            <View style={styles.predictionCard}>
              <View style={styles.predictionRow}>
                <Text style={styles.predictionLabel}>{t("Name")}</Text>
                <Text style={styles.predictionValue} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.68}>
                  {name || "-"}
                </Text>
              </View>
              <View style={styles.predictionRow}>
                <Text style={styles.predictionLabel}>{title}</Text>
                <Text style={styles.predictionValue}>{localizeDigitsInText(number ?? "-", language)}</Text>
              </View>
              <View style={styles.predictionBodyRow}>
                <Text style={styles.predictionLabel}>{t("Properties")} :</Text>
                <Text style={styles.predictionBody}>{properties || "-"}</Text>
              </View>
            </View>
          </Fragment>
        );
      })}
    </>
  );
}

function getDisplayPredictionNumber(item: NumerologyPredictionItem, title: string, pythagorasGrid?: PythagoreanGridResponse | null) {
  const normalizedTitle = title.toLowerCase();
  if (normalizedTitle.includes("soul")) return getSoulPredictionNumber(item, pythagorasGrid?.soulNumber);
  if (normalizedTitle.includes("expression") || normalizedTitle.includes("name number")) {
    return getExpressionPredictionNumber(item, pythagorasGrid);
  }
  return getPredictionNumber(item);
}

function getSoulPredictionNumber(item: NumerologyPredictionItem, fallback?: string | number) {
  const record = item as Record<string, unknown>;
  return (
    getAliasedTextValue(record, ["soulNumber", "soulNo", "soulNameNumber", "soulNameNo", "SOUL_NUMBER"]) ??
    getAliasedTextValue(record, ["number", "value", "numberValue"]) ??
    fallback
  );
}

function getExpressionPredictionNumber(item: NumerologyPredictionItem, pythagorasGrid?: PythagoreanGridResponse | null) {
  const record = item as Record<string, unknown>;
  return (
    getAliasedTextValue(record, ["NAME_NUMBER", "nameNumber", "nameNo"]) ??
    getAliasedTextValue(record, ["number", "value", "numberValue"]) ??
    pythagorasGrid?.nameNumber ??
    pythagorasGrid?.nameNo ??
    getAliasedTextValue(record, ["expressionNumber", "expressionNo"]) ??
    pythagorasGrid?.expressionNumber ??
    pythagorasGrid?.expressionNo
  );
}

function getPythagorasPredictionItems(pythagorasGrid: PythagoreanGridResponse | null) {
  if (!pythagorasGrid) return [];

  const baseRows = normalizePredictionItems(pythagorasGrid.challengePinnacleSoulNameNoPredictions);
  const soulRow = getSoulPredictionItem(pythagorasGrid, baseRows);
  const expressionRow = getExpressionPredictionItem(pythagorasGrid, baseRows);
  const hasSoulRow = baseRows.some((row, index) => isSoulPrediction(row, index));
  const hasExpressionRow = baseRows.some((row, index) => isExpressionPrediction(row, index));

  const rows = baseRows.map((row, index) => {
    const title = formatPredictionTitle(row, index).toLowerCase();
    if (title.includes("soul") && soulRow) return soulRow;
    if ((title.includes("expression") || title.includes("name number")) && expressionRow) return expressionRow;
    return row;
  });

  if (!hasSoulRow && soulRow) rows.push(soulRow);
  if (!hasExpressionRow && expressionRow) rows.push(expressionRow);
  return rows.sort((a, b) => getPredictionDisplayOrder(a) - getPredictionDisplayOrder(b));
}

function getSoulPredictionItem(pythagorasGrid: PythagoreanGridResponse, baseRows: NumerologyPredictionItem[]) {
  const row = baseRows.find((item, index) => isSoulPrediction(item, index));
  if (!row && pythagorasGrid.soulNumber === undefined) return null;

  return {
    ...(row || {}),
    title: "Soul Number",
    number: getSoulPredictionNumber(row || {}, pythagorasGrid.soulNumber)
  } as NumerologyPredictionItem;
}

function getExpressionPredictionItem(pythagorasGrid: PythagoreanGridResponse, baseRows: NumerologyPredictionItem[]) {
  const sources = [
    pythagorasGrid.expressionNumberPredictions,
    pythagorasGrid.expressionNoPredictions,
    pythagorasGrid.expressionPredictions,
    pythagorasGrid.nameNumberPredictions,
    pythagorasGrid.nameNoPredictions
  ];
  const rows = [
    ...sources.flatMap((source) => normalizePredictionItems(source)),
    ...baseRows
  ];
  const expressionRow =
    rows.find((row, index) => isExpressionPrediction(row, index)) ||
    rows.find((row, index) => formatPredictionTitle(row, index).toLowerCase().includes("expression"));
  const expressionNumber =
    pythagorasGrid.nameNumber ??
    pythagorasGrid.nameNo ??
    pythagorasGrid.expressionNumber ??
    pythagorasGrid.expressionNo;

  if (!expressionRow && expressionNumber === undefined) return null;

  return {
    ...(expressionRow || {}),
    title: "Name Number",
    number: getExpressionPredictionNumber(expressionRow || {}, pythagorasGrid) ?? expressionNumber
  } as NumerologyPredictionItem;
}

function getPredictionDisplayOrder(item: NumerologyPredictionItem) {
  const title = formatPredictionTitle(item, 99).toLowerCase();
  if (title.includes("challenge")) return 0;
  if (title.includes("pinnacle")) return 1;
  if (title.includes("soul")) return 2;
  if (title.includes("name number") || title.includes("expression")) return 3;
  return 4;
}

function isSoulPrediction(item: NumerologyPredictionItem, index: number) {
  const title = formatPredictionTitle(item, index).toLowerCase();
  const keys = Object.keys(item as Record<string, unknown>).map(normalizeKey);
  return title.includes("soul") || keys.some((key) => key.includes("soul"));
}

function isExpressionPrediction(item: NumerologyPredictionItem, index: number) {
  const title = formatPredictionTitle(item, index).toLowerCase();
  const keys = Object.keys(item as Record<string, unknown>).map(normalizeKey);
  return (
    title.includes("expression") ||
    title.includes("name number") ||
    keys.some((key) => key === "namenumber" || key === "nameno" || key === "namenumberpredictions" || key === "namenopredictions")
  );
}

function normalizePredictionItems(value: unknown): NumerologyPredictionItem[] {
  if (Array.isArray(value)) return value.flatMap((item) => normalizePredictionItems(item));
  if (!value || typeof value !== "object") return [];

  const record = value as NumerologyPredictionItem;
  if (getPredictionProperties(record) || getPredictionNumber(record) !== undefined) return [record];

  return Object.entries(record).flatMap(([key, nested]) => {
    if (Array.isArray(nested) || (nested && typeof nested === "object")) {
      return normalizePredictionItems(nested).map((item) => ({ ...item, title: String(getTextValue(item.title) ?? key) }));
    }
    return [{ title: key, properties: String(nested ?? "") }];
  });
}

function formatPredictionTitle(item: NumerologyPredictionItem, index: number) {
  const inferred = getInferredPredictionTitle(item, index);
  const title = String(inferred)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();

  return /^expression number$/i.test(title) ? "Name Number" : title;
}

function getInferredPredictionTitle(item: NumerologyPredictionItem, index: number) {
  const predictionTypeTitle = getPredictionTypeTitle(item);
  if (predictionTypeTitle) return predictionTypeTitle;

  const explicitTitle = getTextValue(item.title) || getTextValue(item.name) || getTextValue(item.type) || getTextValue(item.label);
  const explicitTitleText = String(explicitTitle || "").trim();
  if (explicitTitleText && !/^prediction\s*\d+$/i.test(explicitTitleText)) return explicitTitleText;

  const record = item as Record<string, unknown>;
  const text = Object.keys(record).join(" ").toLowerCase();
  if (text.includes("challenge")) return "Challenge Number";
  if (text.includes("pinnacle")) return "Pinnacle Number";
  if (text.includes("soul")) return "Soul Number";
  if (text.includes("expression")) return "Name Number";
  if (text.includes("compound")) return "Compound Name Number";
  if (text.includes("name")) return "Name Number";

  return ["Challenge Number", "Pinnacle Number", "Soul Number", "Name Number"][index] || `Prediction ${index + 1}`;
}

function getPredictionTypeTitle(item: NumerologyPredictionItem) {
  const record = item as Record<string, unknown>;
  const predictionType = getAliasedTextValue(record, ["predictionType", "type"]);
  const normalizedType = normalizeKey(String(predictionType || ""));

  if (normalizedType === "challenge" || normalizedType === "challengenumber") return "Challenge Number";
  if (normalizedType === "pinnacle" || normalizedType === "pinnaclenumber") return "Pinnacle Number";
  if (normalizedType === "soul" || normalizedType === "soulnumber") return "Soul Number";
  if (
    normalizedType === "namenumber" ||
    normalizedType === "nameno" ||
    normalizedType === "expression" ||
    normalizedType === "expressionnumber"
  ) {
    return "Name Number";
  }

  return "";
}

function getPredictionNumber(item: NumerologyPredictionItem) {
  const record = item as Record<string, unknown>;
  return (
    getTextValue(
      item.number ??
        item.value ??
        record.predictionNumber ??
        record.predictionNo ??
        record.numberValue ??
        record.numberNo ??
        record.no ??
        record.challengePinnacleSoulNameNo ??
        record.challengePinnacleSoulNameNumber ??
        record.soulNumber ??
        record.soulNo ??
        record.soulNameNumber ??
        record.soulNameNo ??
        record.expressionNumber ??
        record.expressionNo ??
        record.nameNumber ??
        record.nameNo ??
        record.challengeNumber ??
        record.challengeNo ??
        record.pinnacleNumber ??
        record.pinnacleNo
    ) ?? getTrailingNumber(item.title ?? item.name ?? item.type ?? item.label)
  );
}

function getPredictionProperties(item: NumerologyPredictionItem) {
  return String(item.properties ?? item.prediction ?? item.description ?? item.meaning ?? item.impact ?? item.probableImpact ?? item.text ?? "").trim();
}

function getTextValue(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}

function getAliasedTextValue(record: Record<string, unknown>, aliases: string[]) {
  for (const alias of aliases) {
    const direct = getTextValue(record[alias]);
    if (direct !== undefined) return direct;
  }

  const normalizedAliases = aliases.map(normalizeKey);
  const matchingKey = Object.keys(record).find((key) => normalizedAliases.includes(normalizeKey(key)));
  return matchingKey ? getTextValue(record[matchingKey]) : undefined;
}

function normalizeKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function getTrailingNumber(value: unknown): string | undefined {
  return String(value || "").match(/\d+/g)?.at(-1);
}

function NameValueTable({ table }: { table?: PythagoreanNameTable }) {
  const styles = useStyles();
  const { language } = useTranslation();
  const columnCount = Math.max(table?.letters?.length || 0, table?.tableRows?.[0]?.length || 0);
  const columns = columnCount ? Array.from({ length: columnCount }) : [];

  return (
    <View style={styles.nameTablePanel}>
      <View style={styles.nameValueTable}>
        <View style={styles.nameValueRow}>
          {columns.map((_, index) => (
            <Text key={`letter-${index}`} style={styles.nameValueHeadCell}>
              {table?.letters?.[index] || ""}
            </Text>
          ))}
        </View>
        {(table?.tableRows?.length ? table.tableRows : [[]]).map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} style={styles.nameValueRow}>
            {columns.map((_, columnIndex) => (
              <Text key={`${rowIndex}-${columnIndex}`} style={styles.nameValueCell}>
                {localizeDigitsInText(row[columnIndex] ?? "", language)}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function YearSequenceSeries({ sequence }: { sequence?: PythagoreanNameTableResponse["runningYearSequence"] }) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  const rows = getSequenceRows(sequence);

  return (
    <View style={styles.sequencePanel}>
      <Text style={styles.sequenceTitle}>{t("Year Sequence & Series")}</Text>
      <View style={styles.sequenceHeadRow}>
        <Text style={styles.sequenceHeadCell}>{t("Sequence")}</Text>
        <Text style={styles.sequenceHeadCell}>{t("Series of 2")}</Text>
      </View>
      {rows.map((row, index) => (
        <View key={`${row.sequence}-${index}`} style={styles.sequenceRow}>
          <Text style={styles.sequenceCell}>{localizeDigitsInText(row.sequence, language)}</Text>
          <Text style={styles.sequenceCell}>{localizeDigitsInText(row.series, language)}</Text>
        </View>
      ))}
    </View>
  );
}

function getSequenceRows(sequence?: PythagoreanNameTableResponse["runningYearSequence"]) {
  const sequences = sequence?.sequence?.length ? sequence.sequence : ["-"];
  const series = sequence?.twoSeries || [];
  return sequences.map((sequenceValue, index) => ({
    sequence: sequenceValue,
    series: series[index] ?? ""
  }));
}

function CountRow({ counts }: { counts?: Record<string, number> }) {
  const styles = useStyles();
  const { language, t } = useTranslation();

  return (
    <View style={styles.countPanel}>
      <View style={styles.countHeadingBox}>
        <Text style={styles.countHeading} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.65}>
          {t("Number count")}
        </Text>
      </View>
      <View style={styles.countRow}>
        {Array.from({ length: 9 }, (_, index) => {
          const numberKey = String(index + 1);
          return (
            <Fragment key={numberKey}>
              {index > 0 ? <View style={styles.countDivider} /> : null}
              <View style={styles.countItem}>
                <Text style={styles.countNumber}>{localizeDigitsInText(numberKey, language)}</Text>
                <Text style={styles.countValue}>{localizeDigitsInText(counts?.[numberKey] ?? 0, language)}</Text>
              </View>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

function formatNumberList(values?: number[]) {
  return values?.length ? values.join(", ") : "-";
}

export function buildPythagorasExportSections({
  dob,
  fullName,
  gender,
  language,
  nameTable,
  pythagorasGrid,
  t
}: {
  dob: string;
  fullName: string;
  gender: string;
  language: ReturnType<typeof useTranslation>["language"];
  nameTable: PythagoreanNameTableResponse | null;
  pythagorasGrid: PythagoreanGridResponse | null;
  t: ReturnType<typeof useTranslation>["t"];
}): Promise<NumerologyExportSection[]> {
  const challengeRows = getChallengePinnacleRows(pythagorasGrid);
  const predictionRows = getPythagorasPredictionItems(pythagorasGrid);
  return translateUniqueTexts([
    "Pythagoras Grid",
    "Pythagorean number placement arranged as a Lu Shu style grid for repeated and missing number analysis.",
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
    "Inner Nature",
    "Life Path",
    "Number Count",
    "Missing and Repeated",
    "Missing Numbers",
    "Repeated Numbers",
    "Soul Number",
    "Name",
    "Challenge and Pinnacle",
    "Order",
    "Pinnacle Number",
    "Challenge Number",
    "Period (Year)",
    "Running Age",
    "First Name",
    "Last Name",
    "Year Sequence & Series",
    "Sequence",
    "Series of 2",
    "First",
    "Second",
    "Third",
    "Forth",
    "Properties",
    ...predictionRows.flatMap((row, index) => {
      const title = formatPredictionTitle(row, index);
      const numberLabel = title.toLowerCase().includes("number") ? title : `${title} Number`;
      return [title, numberLabel, getPredictionProperties(row)].filter(Boolean);
    })
  ], language).then((translationMap) => {
    const tx = (text: string) => translationMap.get(text) || t(text);

    return [
    {
      title: tx("Pythagoras Grid"),
      variant: "intro",
      rows: [[tx("Pythagorean number placement arranged as a Lu Shu style grid for repeated and missing number analysis.")]]
    },
    {
      title: tx("Person Details"),
      rows: [
        [tx("Full Name"), tx("Date of Birth"), tx("Gender")],
        [fullName, localizeDigitsInText(dob, language), tx(gender)]
      ]
    },
    {
      title: tx("Pythagoras Grid"),
      variant: "loShuGrid",
      rows: [
        [tx("Top Row"), ...(pythagorasGrid?.grid?.topRow || []).map((value) => localizeDigitsInText(value || "-", language))],
        [tx("Middle Row"), ...(pythagorasGrid?.grid?.middleRow || []).map((value) => localizeDigitsInText(value || "-", language))],
        [tx("Bottom Row"), ...(pythagorasGrid?.grid?.bottomRow || []).map((value) => localizeDigitsInText(value || "-", language))]
      ]
    },
    {
      title: tx("Numbers"),
      variant: "summary",
      rows: [
        [tx("Personality Number"), localizeDigitsInText(pythagorasGrid?.driverNumber ?? "-", language), tx("Inner Nature")],
        [tx("Destiny Number"), localizeDigitsInText(pythagorasGrid?.destinyNumber ?? "-", language), tx("Life Path")]
      ]
    },
    {
      title: tx("Number Count"),
      variant: "count",
      rows: [
        ...Array.from({ length: 9 }, (_, index) => {
          const key = String(index + 1);
          return [localizeDigitsInText(key, language), localizeDigitsInText(pythagorasGrid?.counts?.[key] ?? 0, language)];
        })
      ]
    },
    {
      title: tx("Missing and Repeated"),
      variant: "splitPanel",
      rows: [
        [tx("Missing Numbers"), localizeDigitsInText(formatNumberList(pythagorasGrid?.missingNumbers), language)],
        [tx("Repeated Numbers"), localizeDigitsInText(formatNumberList(pythagorasGrid?.repeatedNumbers), language)]
      ]
    },
    {
      title: tx("Soul Number"),
      variant: "soul",
      rows: [
        [tx("Name"), fullName],
        [tx("Soul Number"), localizeDigitsInText(pythagorasGrid?.soulNumber ?? "-", language)]
      ]
    },
    {
      title: tx("Challenge and Pinnacle"),
      rows: [
        [tx("Order"), tx("Pinnacle Number"), tx("Challenge Number"), tx("Period (Year)")],
        ...challengeRows.map((row) => [
          tx(row.order),
          localizeDigitsInText(row.pinnacle ?? "-", language),
          localizeDigitsInText(row.challenge ?? "-", language),
          localizeDigitsInText(row.period || "-", language)
        ]),
        [tx("Running Age"), localizeDigitsInText(pythagorasGrid?.runningAge ?? "-", language), tx("Pinnacle Number"), localizeDigitsInText(getPinnacleSummaryValue(pythagorasGrid?.pinnacleNumber), language)]
      ]
    },
    ...predictionRows.map((row, index) => {
      const title = formatPredictionTitle(row, index);
      const number = getDisplayPredictionNumber(row, title, pythagorasGrid);
      const numberLabel = title.toLowerCase().includes("number") ? title : `${title} Number`;
      return {
        title: tx(title),
        variant: "soul" as const,
        rows: [
          [tx("Name"), fullName],
          [tx(numberLabel), localizeDigitsInText(number ?? "-", language)],
          [tx("Properties"), tx(getPredictionProperties(row) || "-")]
        ]
      };
    }),
    {
      title: tx("First Name"),
      layout: "wide",
      rows: buildNameTableExportRows(nameTable?.firstNameTable, language)
    },
    {
      title: tx("Last Name"),
      layout: "wide",
      rows: buildNameTableExportRows(nameTable?.lastNameTable, language)
    },
    {
      title: tx("Year Sequence & Series"),
      rows: [
        [tx("Sequence"), tx("Series of 2")],
        ...getSequenceRows(nameTable?.runningYearSequence).map((row) => [
          localizeDigitsInText(row.sequence, language),
          localizeDigitsInText(row.series, language)
        ])
      ]
    }
  ];
  });
}

function getChallengePinnacleRows(pythagorasGrid: PythagoreanGridResponse | null) {
  const challengeNumber = pythagorasGrid?.challengeNumber;
  const pinnacleNumber = pythagorasGrid?.pinnacleNumber;
  return [
    {
      order: "First",
      pinnacle: pinnacleNumber?.firstPinnacleNumber,
      challenge: challengeNumber?.firstChallengeNumber ?? challengeNumber?.challengeOne,
      period: pinnacleNumber?.firstPinnacleTimePeriod ?? pinnacleNumber?.firstChallengeTimePeriod ?? challengeNumber?.firstChallengeTimePeriod
    },
    {
      order: "Second",
      pinnacle: pinnacleNumber?.secondPinnacleNumber,
      challenge: challengeNumber?.secondChallengeNumber ?? challengeNumber?.challengeTwo,
      period: pinnacleNumber?.secondPinnacleTimePeriod ?? pinnacleNumber?.secondChallengeTimePeriod ?? challengeNumber?.secondChallengeTimePeriod
    },
    {
      order: "Third",
      pinnacle: pinnacleNumber?.thirdPinnacleNumber,
      challenge: challengeNumber?.thirdChallengeNumber ?? challengeNumber?.challengeThree,
      period: pinnacleNumber?.thirdPinnacleTimePeriod ?? pinnacleNumber?.thirdChallengeTimePeriod ?? challengeNumber?.thirdChallengeTimePeriod
    },
    {
      order: "Forth",
      pinnacle: pinnacleNumber?.fourthPinnacleNumber,
      challenge: challengeNumber?.fourthChallengeNumber ?? challengeNumber?.challengeFour,
      period: pinnacleNumber?.fourthPinnacleTimePeriod ?? pinnacleNumber?.fourthChallengeTimePeriod ?? challengeNumber?.fourthChallengeTimePeriod
    }
  ];
}

function buildNameTableExportRows(table: PythagoreanNameTable | undefined, language: ReturnType<typeof useTranslation>["language"]) {
  const columnCount = Math.max(table?.letters?.length || 0, table?.tableRows?.[0]?.length || 0);
  if (!columnCount) return [["-"]];
  const columns = Array.from({ length: columnCount });

  return [
    columns.map((_, index) => table?.letters?.[index] || ""),
    ...(table?.tableRows?.length ? table.tableRows : [[]]).map((row) =>
      columns.map((_, columnIndex) => localizeDigitsInText(row[columnIndex] ?? "", language))
    )
  ];
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : "#f8f7f2" },
  header: {
    minHeight: 58,
    borderBottomWidth: 1,
    borderBottomColor: dark ? night.border : colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    gap: spacing.sm
  },
  headerTitle: { flex: 1, minWidth: 0, color: dark ? night.ink : colors.ink, fontWeight: "700", fontSize: 12, lineHeight: 19, textAlign: "center" },
  headerButtonLabel: { fontWeight: "700" },
  scroll: { flex: 1 },
  content: { alignSelf: "center", width: "100%", maxWidth: 420, minHeight: "100%", backgroundColor: dark ? night.surface : "#ffffc9", padding: spacing.lg, paddingBottom: 104, gap: spacing.lg },
  pythagorasGrid: {
    alignSelf: "center",
    width: 241,
    height: 183,
    borderRadius: 0,
    backgroundColor: dark ? night.surface : "#fff",
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 6,
    gap: 4,
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6
  },
  gridCell: {
    width: 73.6,
    height: 54.4,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: dark ? night.border : "#d9d9d9",
    backgroundColor: dark ? night.surface : "#f8fff6",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1
  },
  gridCellEmpty: { backgroundColor: dark ? night.raised : "#eeeeee", borderColor: dark ? night.border : "#d7d7d7" },
  gridText: { color: dark ? night.ink : "#111", fontSize: 20, fontWeight: "900", textAlign: "center" },
  gridTextEmpty: { color: dark ? night.ink : "#9a9a9a" },
  statPanel: {
    minHeight: 112,
    borderRadius: 8,
    backgroundColor: dark ? night.surface : "#fff",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 7,
    elevation: 5
  },
  statItem: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    paddingVertical: 8
  },
  statDivider: { width: 1, alignSelf: "stretch", backgroundColor: dark ? night.raised : "#e1e1e1" },
  statLabel: { color: dark ? night.muted : "#777", fontSize: 10, lineHeight: 15, fontWeight: "900", textAlign: "center" },
  statLabelEmphasis: { color: dark ? night.ink : "#111", fontSize: 14, lineHeight: 18, fontWeight: "700" },
  statValue: { color: dark ? night.green : "#136a28", fontSize: 13, lineHeight: 28, fontWeight: "600", textAlign: "center", marginTop: 3 },
  statValueEmphasis: { fontSize: 30, lineHeight: 36, fontWeight: "900" },
  statNote: { color: dark ? night.muted : "#777", fontSize: 10, lineHeight: 13, fontWeight: "800", textAlign: "center", marginTop: 1 },
  countPanel: {
    minHeight: 58,
    borderRadius: 8,
    backgroundColor: dark ? night.surface : "#fff",
    overflow: "hidden",
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.13,
    shadowRadius: 6,
    elevation: 4
  },
  countHeadingBox: {
    width: "100%",
    borderBottomWidth: 1,
    borderBottomColor: dark ? night.border : "#e1e1e1",
    // alignItems: "flex-start",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 7
  },
  countHeading: {
    color: dark ? night.green : "#145c24",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
    textAlign: "center"
  },
  countRow: { flex: 1, minHeight: 54, flexDirection: "row", alignItems: "center" },
  countItem: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10
  },
  countDivider: { width: 1, alignSelf: "stretch", backgroundColor: dark ? night.raised : "#e1e1e1" },
  countNumber: { color: dark ? night.muted : "#777", fontSize: 14, lineHeight: 13, fontWeight: "700", textAlign: "center" },
  countValue: { color: dark ? night.green : "#136a28", fontSize: 14, lineHeight: 21, fontWeight: "800", textAlign: "center", marginTop: 10 },
  missingRepeatedPanel: {
    borderRadius: 8,
    backgroundColor: dark ? night.surface : "#fff",
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 7,
    elevation: 5
  },
  missingRepeatedRow: { minHeight: 62, flexDirection: "row" },
  missingRepeatedCell: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 8 },
  missingRepeatedDivider: { width: 1, backgroundColor: dark ? night.raised : "#d6d6d6" },
  missingRepeatedValueDivider: { width: "100%", height: 1, backgroundColor: dark ? night.raised : "#d6d6d6", marginTop: 7, marginBottom: 6 },
  missingRepeatedLabel: { color: dark ? night.ink : "#000", fontSize: 14, lineHeight: 17, fontWeight: "800", textAlign: "center" },
  missingRepeatedValue: { color: dark ? night.ink : "#000", fontSize: 13, lineHeight: 17, fontWeight: "900", textAlign: "center" },
  soulCard: {
    borderRadius: 8,
    backgroundColor: dark ? night.surface : "#fffdf5",
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 7,
    elevation: 5
  },
  soulRow: { minHeight: 42, flexDirection: "row", borderBottomWidth: 1, borderBottomColor: dark ? night.border : "#d6d6d6" },
  soulLabel: { flex: 1, borderRightWidth: 1, borderRightColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 14, lineHeight: 17, fontWeight: "700", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 6, paddingVertical: 6 },
  soulName: { flex: 1.35, color: dark ? night.ink : "#000", fontSize: 14, lineHeight: 17, fontWeight: "700", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 6, paddingVertical: 6 },
  soulValue: { flex: 1.35, color: dark ? night.ink : "#000", fontSize: 13, lineHeight: 17, fontWeight: "600", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 6, paddingVertical: 6 },
  nameNumberSectionHeading: { backgroundColor: dark ? night.negative : "#ffc6d9", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 19, fontWeight: "800", textAlign: "center", paddingHorizontal: 10, paddingVertical: 8 },
  predictionCard: { borderWidth: 1, borderColor: dark ? night.border : "#8f8f78", borderRadius: 3, backgroundColor: dark ? night.surface : "#fffff8", overflow: "hidden" },
  predictionRow: { minHeight: 34, flexDirection: "row", borderBottomWidth: 1, borderBottomColor: dark ? night.border : "#8f8f78" },
  predictionBodyRow: { minHeight: 58, flexDirection: "row" },
  predictionLabel: { flex: 1, borderRightWidth: 1, borderRightColor: dark ? night.border : "#8f8f78", color: dark ? night.ink : "#000", fontSize: 11, lineHeight: 14, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 5, paddingVertical: 5 },
  predictionValue: { flex: 1.35, color: dark ? night.ink : "#000", fontSize: 12, lineHeight: 15, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 5, paddingVertical: 5 },
  predictionBody: { flex: 1.35, color: dark ? night.ink : "#000", fontSize: 10, lineHeight: 13, fontWeight: "600", textAlign: "left", textAlignVertical: "top", paddingHorizontal: 5, paddingVertical: 6 },
  challengeBlock: {
    borderRadius: 8,
    padding: 0
  },
  challengeTable: {
    borderWidth: 1,
    borderColor: dark ? night.border : "#d6d6d6",
    borderRadius: 6,
    overflow: "hidden"
  },
  challengeRow: { minHeight: 38, flexDirection: "row" },
  challengeHeadCell: { flex: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", backgroundColor: dark ? night.positive : "#d8f4d1", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 17, fontWeight: "800", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 6 },
  challengeCell: { flex: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 17, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 6 },
  challengeOrderCell: { backgroundColor: dark ? night.positive : "#efffc8" },
  challengeNumberCell: { flex: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", backgroundColor: dark ? night.surface : "#fbffac", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 18, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 6 },
  challengePeriodCell: { flex: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", backgroundColor: dark ? night.surface : "#fbffac", color: dark ? night.ink : "#000", fontSize: 14, lineHeight: 17, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 6 },
  orderCell: { flex: 0.75 },
  challengeSummary: { marginTop: 12, borderWidth: 1, borderColor: dark ? night.border : "#d6d6d6", borderRadius: 6, overflow: "hidden" },
  challengeFooterRow: { minHeight: 34, flexDirection: "row" },
  challengeFooterLabel: { flex: 3, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 17, fontWeight: "800", textAlignVertical: "center", paddingHorizontal: 9, paddingVertical: 6 },
  challengeFooterValue: { flex: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 18, fontWeight: "900", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 5, paddingVertical: 6 },
  nameTableSectionHeading: { backgroundColor: dark ? night.negative : "#ffc6d9", color: dark ? night.ink : "#000", fontSize: 15, lineHeight: 19, fontWeight: "800", textAlign: "center", paddingHorizontal: 10, paddingVertical: 8 },
  nameTablePanel: {
    borderWidth: 1,
    borderColor: dark ? night.border : "#d6d6d6",
    borderRadius: 6,
    backgroundColor: dark ? night.surface : "#fff",
    overflow: "hidden",
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.13,
    shadowRadius: 6,
    elevation: 4
  },
  nameTableTitle: { color: dark ? night.ink : "#000", fontSize: 13, lineHeight: 17, fontWeight: "700", textAlign: "center", paddingVertical: 6 },
  nameValueTable: { width: "100%" },
  nameValueRow: { minHeight: 25, flexDirection: "row" },
  nameValueHeadCell: { flex: 1, borderTopWidth: 1, borderRightWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 13, lineHeight: 15, fontWeight: "700", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 2, paddingVertical: 4 },
  nameValueCell: { flex: 1, borderTopWidth: 1, borderRightWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 12, lineHeight: 14, fontWeight: "600", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 2, paddingVertical: 4 },
  sequencePanel: {
    borderWidth: 1,
    borderColor: dark ? night.border : "#d6d6d6",
    borderRadius: 6,
    backgroundColor: dark ? night.surface : "#fff",
    overflow: "hidden",
    shadowColor: "#0d3440",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.13,
    shadowRadius: 6,
    elevation: 4
  },
  sequenceTitle: { borderBottomWidth: 1, borderBottomColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 14, lineHeight: 18, fontWeight: "700", textAlign: "center", paddingHorizontal: 6, paddingVertical: 6 },
  sequenceHeadRow: { minHeight: 28, flexDirection: "row" },
  sequenceHeadCell: { flex: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 13, lineHeight: 16, fontWeight: "700", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 5 },
  sequenceRow: { minHeight: 27, flexDirection: "row" },
  sequenceCell: { flex: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#d6d6d6", color: dark ? night.ink : "#000", fontSize: 12, lineHeight: 15, fontWeight: "600", textAlign: "center", textAlignVertical: "center", paddingHorizontal: 4, paddingVertical: 5 },
  validation: { color: dark ? night.danger : colors.danger, fontSize: 12, fontWeight: "800", lineHeight: 17 }
}));
