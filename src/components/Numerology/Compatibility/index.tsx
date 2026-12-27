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
import { NumerologyExportButton, NumerologyExportSection } from "@/components/Numerology/NumerologyExport";
import { defaultGrid } from "@/components/Numerology/Lushu-grid/constants";
import { LoShuGrid } from "@/components/Numerology/Lushu-grid/LoShuGrid";
import { localizeDigitsInText } from "@/components/Numerology/Lushu-grid/utils";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  CompatibilityGridResponse,
  getCompatibilityGrid,
  LoShuGridResponse,
  NumerologyPayload
} from "@/services/numerology.service";
import { translateUniqueTexts } from "@/services/translation.service";

export function CompatibilityRelationshipScreen() {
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
  const mobileNumber = String(params.mobileNumber || "");
  const personA = useMemo<NumerologyPayload>(
    () => ({
      fullName: String(params.fullName || ""),
      dob: String(params.dob || ""),
      gender: String(params.gender || "Male")
    }),
    [params.dob, params.fullName, params.gender]
  );
  const personB = useMemo<NumerologyPayload>(
    () => ({
      fullName: String(params.personBFullName || ""),
      dob: String(params.personBDob || ""),
      gender: String(params.personBGender || "Female")
    }),
    [params.personBDob, params.personBFullName, params.personBGender]
  );
  const [report, setReport] = useState<CompatibilityGridResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasPersonBData = personB.fullName.trim().length > 1 && /^\d{2}-\d{2}-\d{4}$/.test(personB.dob.trim()) && personB.gender;

  const [refreshVersion, setRefreshVersion] = useState(0);
  const pageRefresh = usePageRefresh({ busy: loading, onRefresh: () => setRefreshVersion(value => value + 1) });

  useEffect(() => {
    let mounted = true;

    async function loadCompatibility() {
      if (!hasPersonBData) {
        router.replace({
          pathname: "/astrologer/numerology",
          params: {
            fullName: personA.fullName,
            dob: personA.dob,
            gender: personA.gender,
            calculation: "compatibility-relationship",
            mobileNumber,
            personBFullName: personB.fullName,
            personBDob: personB.dob,
            personBGender: personB.gender
          }
        });
        return;
      }

      try {
        setLoading(true);
        setError(null);
        setReport(null);
        const response = await getCompatibilityGrid({ personA, personB }, language);
        if (mounted) setReport(response);
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err, "Unable to load compatibility report"));
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadCompatibility();
    return () => {
      mounted = false;
    };
  }, [refreshVersion, hasPersonBData, language, mobileNumber, personA, personB]);

  if (loading) return <LoadingState label="Loading compatibility report" />;
  if (error && !report) return (
    <ScrollView {...pageRefresh}>
      <ErrorState message={error} onRetry={() => router.replace("/astrologer/numerology")} />
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Button mode="text" icon="arrow-left" compact onPress={() => router.back()}>{t("Back")}</Button>
        <Text variant="headlineSmall" style={styles.headerTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{t("Numerology")}</Text>
        <LanguageSelector />
      </View>
      <ScrollView {...pageRefresh} style={styles.scroll} contentContainerStyle={styles.content} stickyHeaderIndices={[0]} showsVerticalScrollIndicator={false}>
        <NumerologyCalculationTabs
          active="compatibility-relationship"
          fullName={personA.fullName}
          dob={personA.dob}
          gender={personA.gender}
          mobileNumber={mobileNumber}
          personBFullName={personB.fullName}
          personBDob={personB.dob}
          personBGender={personB.gender}
        />
        <SectionLabel title={t("Compatibility Analysis")} />
        <PersonReportSection title={t("Lo Shu Grid-A")} name={personA.fullName} gender={personA.gender} fallbackDob={personA.dob} data={report?.personA} />
        <PersonReportSection title={t("Lo Shu Grid-B")} name={personB.fullName} gender={personB.gender} fallbackDob={personB.dob} data={report?.personB} />
        <RelationshipChart data={report} />
        <SynergicGridSection data={report} />
        <CompatibilityAnalysisTable data={report} />
        {error ? <Text style={styles.validation}>{error}</Text> : null}
      </ScrollView>
      <NumerologyExportButton
        coverPage={{ name: personA.fullName, secondName: personB.fullName, dateOfBirth: personA.dob }}
        blink
        fixed
        title={`${t("Compatibility/Relationship")} - ${personA.fullName}`}
        fileName={`compatibility-relationship-${personA.fullName}-${personB.fullName}`}
        sections={() => buildCompatibilityExportSections({ language, personA, personB, report, t })}
      />
      <AstrologerBottomNav active="home" respectSafeArea />
    </SafeAreaView>
  );
}

function buildCompatibilityExportSections({
  language,
  personA,
  personB,
  report,
  t
}: {
  language: ReturnType<typeof useTranslation>["language"];
  personA: NumerologyPayload;
  personB: NumerologyPayload;
  report: CompatibilityGridResponse | null;
  t: ReturnType<typeof useTranslation>["t"];
}): Promise<NumerologyExportSection[]> {
  return translateUniqueTexts([
    "Compatibility/Relationship",
    "Relationship compatibility using both Lo Shu grids and combined numbers.",
    "People Details",
    "Person",
    "Full Name",
    "Date of Birth",
    "Gender",
    "Person A",
    "Person B",
    "Male",
    "Female",
    "Other",
    "Person A Grid",
    "Person A Numbers",
    "Person A Meta",
    "Person B Grid",
    "Person B Numbers",
    "Person B Meta",
    "Top Row",
    "Middle Row",
    "Bottom Row",
    "Name",
    "Date / Zodiac",
    "Compatibility",
    "Particular",
    "Relation",
    "Personality",
    "Destiny",
    "Zodiac",
    "Mixed Grid",
    "Mixed Numbers",
    "Missing Numbers",
    "Repeated Numbers",
    "Mixed Counts",
    "Personality Number",
    "Destiny Number",
    "Kua Number",
    "Name Number",
    "Running Age",
    "Zodiac Number",
    "Compatibility Analysis",
    "Lo Shu Grid-A",
    "Lo Shu Grid-B",
    "Relationship Chart",
    "Particular (Number)",
    "Grid A",
    "Grid B",
    "Synergic Grid",
    "Synergic Arrow Completion",
    "S. No.",
    "Synergic Arrow",
    ...buildSynergicArrowRows().map((row) => row.label),
    "Compatibility Numerology Analysis",
    "Complimentary Number Shared By Grid (A) to (B)",
    "Complimentary Number Shared By Grid (B) to (A)",
    "Complimentary Arrow Completion",
    "Arrow",
    "Inner Nature",
    "Life Path",
    "Years",
    "Zodiac Sign",
    ...[
      report?.compatibility?.personalityStatus,
      report?.compatibility?.destinyStatus,
      report?.compatibility?.zodiacStatus,
      report?.personA?.zodiacSign,
      report?.personB?.zodiacSign
    ].filter((value): value is string => Boolean(value?.trim()))
  ], language).then((translationMap) => {
    const tx = (text: string) => translationMap.get(text) || t(text);
    const synergicCounts = getSynergicArrowCounts(report);
    const complementaryNumbers = getComplementaryNumbers(report);
    const relationRows = [
      [tx("Personality"), localizeDigitsInText(report?.personA?.driverNumber ?? "-", language), localizeDigitsInText(report?.personB?.driverNumber ?? "-", language), report?.compatibility?.personalityStatus ? tx(formatRelation(report.compatibility.personalityStatus)) : "-"],
      [tx("Destiny"), localizeDigitsInText(report?.personA?.destinyNumber ?? "-", language), localizeDigitsInText(report?.personB?.destinyNumber ?? "-", language), report?.compatibility?.destinyStatus ? tx(formatRelation(report.compatibility.destinyStatus)) : "-"],
      [tx("Zodiac"), localizeDigitsInText(report?.personA?.zodiacNumber ?? "-", language), localizeDigitsInText(report?.personB?.zodiacNumber ?? "-", language), report?.compatibility?.zodiacStatus ? tx(formatRelation(report.compatibility.zodiacStatus)) : "-"]
    ].flat();
    const synergicArrows = buildCompletedSynergicArrowRows(synergicCounts).flatMap((row) => [
      localizeDigitsInText(row.index, language),
      tx(row.label)
    ]);

    return [
    {
      title: tx("Compatibility/Relationship"),
      variant: "compatibilityPage",
      rows: [
        ["heading", tx("Compatibility Analysis")],
        buildCompatibilityPersonExportRow(tx("Lo Shu Grid-A"), personA.fullName, report?.personA?.dob || personA.dob, personA.gender, report?.personA, language, tx),
        buildCompatibilityPersonExportRow(tx("Lo Shu Grid-B"), personB.fullName, report?.personB?.dob || personB.dob, personB.gender, report?.personB, language, tx),
        [
          "relationship",
          tx("Relationship Chart"),
          tx("Particular (Number)"),
          tx("Grid A"),
          tx("Grid B"),
          tx("Relation"),
          ...relationRows
        ],
        [
          "synergic",
          tx("Synergic Grid"),
          tx("Synergic Arrow Completion"),
          tx("S. No."),
          tx("Synergic Arrow"),
          ...buildGridRows(report?.mixedGrid, report?.mixedCounts).flat().map((value) => localizeDigitsInText(value || "-", language)),
          ...synergicArrows
        ],
        [
          "analysis",
          tx("Complimentary Number Analysis"),
          tx("Complimentary Number Shared By Grid (A) to (B)"),
          localizeDigitsInText(formatNumberList(complementaryNumbers.aToB), language),
          tx("Complimentary Number Shared By Grid (B) to (A)"),
          localizeDigitsInText(formatNumberList(complementaryNumbers.bToA), language),
          tx("Complimentary Arrow Completion"),
          localizeDigitsInText(`${countCompletedArrows(synergicCounts)} ${tx("Arrow")}`, language)
        ]
      ]
    }
  ];
  });
}

function buildCompatibilityPersonExportRow(
  title: string,
  name: string,
  dob: string,
  gender: string,
  person: LoShuGridResponse | undefined,
  language: ReturnType<typeof useTranslation>["language"],
  tx: (text: string) => string
) {
  return [
    "person",
    title,
    tx("Name"),
    name,
    tx("DOB"),
    localizeDigitsInText(dob || "-", language),
    tx("Gender"),
    tx(gender || "-"),
    tx("Personality Number"),
    localizeDigitsInText(person?.driverNumber ?? "-", language),
    tx("Inner Nature"),
    tx("Destiny Number"),
    localizeDigitsInText(person?.destinyNumber ?? "-", language),
    tx("Life Path"),
    tx("Running Age"),
    localizeDigitsInText(person?.runningAge ?? "-", language),
    tx("Years"),
    tx("Zodiac"),
    localizeDigitsInText(person?.zodiacNumber ?? "-", language),
    person?.zodiacSign ? tx(person.zodiacSign) : tx("Zodiac Sign"),
    ...buildGridRows(person?.grid, person?.counts).flat().map((value) => localizeDigitsInText(value || "-", language))
  ];
}

function SectionLabel({ title }: { title: string }) {
  const styles = useStyles();
  return (
    <View style={styles.sectionLabel}>
      <Text style={styles.sectionLabelText} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.68}>{title}</Text>
    </View>
  );
}

function PersonReportSection({
  data,
  fallbackDob,
  gender,
  name,
  title
}: {
  data?: LoShuGridResponse;
  fallbackDob: string;
  gender: string;
  name: string;
  title: string;
}) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  return (
    <View style={styles.reportBlock}>
      <Text style={styles.blockTitle}>{title}</Text>
      <View style={styles.infoTable}>
        <InfoRow label={t("Name")} value={name || "-"} />
        <InfoRow label={t("DOB")} value={localizeDigitsInText(data?.dob || fallbackDob || "-", language)} />
        <InfoRow label={t("Gender")} value={t(gender || "-")} last />
      </View>
      <LoShuGrid grid={data?.grid} />
      <View style={styles.numberGrid}>
        <NumberCard label={t("Personality Number")} value={data?.driverNumber} note={t("Inner Nature")} />
        <NumberCard label={t("Destiny Number")} value={data?.destinyNumber} note={t("Life Path")} />
        <NumberCard label={t("Running Age")} value={data?.runningAge} note={t("Years")} />
        <NumberCard label={t("Zodiac")} value={data?.zodiacNumber} note={data?.zodiacSign || t("Zodiac Sign")} />
      </View>
    </View>
  );
}

function NumberCard({ label, note, value }: { label: string; note: string; value?: number }) {
  const styles = useStyles();
  const { language } = useTranslation();
  return (
    <View style={styles.numberCard}>
      <Text style={styles.numberLabel} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.65}>{label}</Text>
      <Text style={styles.numberValue}>{localizeDigitsInText(value ?? "-", language)}</Text>
      <Text style={styles.numberNote} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.62}>{note}</Text>
    </View>
  );
}

function RelationshipChart({ data }: { data: CompatibilityGridResponse | null }) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  const rows = [
    [t("Personality"), data?.personA?.driverNumber, data?.personB?.driverNumber, data?.compatibility?.personalityStatus],
    [t("Destiny"), data?.personA?.destinyNumber, data?.personB?.destinyNumber, data?.compatibility?.destinyStatus],
    [t("Zodiac"), data?.personA?.zodiacNumber, data?.personB?.zodiacNumber, data?.compatibility?.zodiacStatus]
  ];

  return (
    <View style={styles.tablePanel}>
      <View style={styles.relationshipTable}>
        <Text style={styles.relationshipTitle}>{t("Relationship Chart")}</Text>
        <RelationshipRow cells={[t("Particular (Number)"), t("Grid A"), t("Grid B"), t("Relation")]} header />
        {rows.map((row) => (
          <RelationshipRow
            key={String(row[0])}
            cells={[
              String(row[0]),
              localizeDigitsInText(row[1] ?? "-", language),
              localizeDigitsInText(row[2] ?? "-", language),
              String(row[3] || "-")
            ]}
          />
        ))}
      </View>
    </View>
  );
}

function SynergicGridSection({ data }: { data: CompatibilityGridResponse | null }) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  const arrows = buildCompletedSynergicArrowRows(getSynergicArrowCounts(data));

  return (
    <View style={styles.tablePanel}>
      <SectionLabel title={t("Synergic Grid")} />
      <LoShuGrid grid={data?.mixedGrid} />
      <Text style={styles.redTableTitle}>{t("Synergic Arrow Completion")}</Text>
      <View style={styles.synergicArrowTable}>
        <TableRow cells={[t("S. No."), t("Synergic Arrow")]} cellStyle={styles.synergicArrowCell} header />
        {arrows.map((row) => (
          <TableRow
            key={row.label}
            cells={[localizeDigitsInText(row.index, language), t(row.label)]}
            cellStyle={styles.synergicArrowCell}
          />
        ))}
      </View>
    </View>
  );
}

function CompatibilityAnalysisTable({ data }: { data: CompatibilityGridResponse | null }) {
  const styles = useStyles();
  const { language, t } = useTranslation();
  const synergicCounts = getSynergicArrowCounts(data);
  const complementaryNumbers = getComplementaryNumbers(data);

  return (
    <View style={styles.tablePanel}>
      <Text style={[styles.analysisTitle, styles.borderlessAnalysisTitle]}>{t("Complimentary Number Analysis")}</Text>
      <View style={styles.borderlessCountGrid}>
        <InfoRow label={t("Complimentary Number Shared By Grid (A) to (B)")} value={localizeDigitsInText(formatNumberList(complementaryNumbers.aToB), language)} analysis borderless />
        <InfoRow label={t("Complimentary Number Shared By Grid (B) to (A)")} value={localizeDigitsInText(formatNumberList(complementaryNumbers.bToA), language)} analysis borderless />
        <InfoRow label={t("Complimentary Arrow Completion")} value={localizeDigitsInText(`${countCompletedArrows(synergicCounts)} ${t("Arrow")}`, language)} analysis borderless last />
      </View>
    </View>
  );
}

function GridTable({
  counts,
  emphasized = false,
  grid
}: {
  counts?: Record<string, number>;
  emphasized?: boolean;
  grid?: LoShuGridResponse["grid"];
}) {
  const styles = useStyles();
  const { language } = useTranslation();
  const rows = buildGridRows(grid, counts);
  return (
    <View style={[styles.gridShadowWrap, emphasized && styles.gridTableEmphasized]}>
      <View style={styles.gridTable}>
        {rows.map((row, rowIndex) => (
          <View key={`grid-row-${rowIndex}`} style={styles.gridRow}>
            {Array.from({ length: 3 }, (_, colIndex) => {
          const value = row[colIndex] || "";
          return (
            <View
              key={`${rowIndex}-${colIndex}`}
              style={[
                styles.gridCell,
                colIndex === 2 && styles.gridLastColumn,
                rowIndex === 2 && styles.gridLastRow
              ]}
            >
              <Text
                style={[styles.gridCellText, emphasized && value ? styles.gridCellEmphasizedText : null]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.62}
              >
                {localizeDigitsInText(value, language)}
              </Text>
            </View>
          );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function InfoRow({ analysis = false, borderless = false, label, value, last = false }: { analysis?: boolean; borderless?: boolean; label: string; value: string; last?: boolean }) {
  const styles = useStyles();
  const { language } = useTranslation();
  return (
    <View style={[styles.infoRow, last && styles.lastRow]}>
      <Text style={[styles.infoLabel, analysis && styles.analysisLabel, borderless && styles.borderlessInfoCell]}>{label}</Text>
      <Text style={[styles.infoValue, analysis && styles.analysisValue, borderless && styles.borderlessInfoCell]}>{localizeDigitsInText(value, language)}</Text>
    </View>
  );
}

function TableRow({ cells, cellStyle, header = false }: { cells: string[]; cellStyle?: object; header?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.tableRow, header && styles.tableHeader]}>
      {cells.map((cell, index) => (
        <Text
          key={`${cell}-${index}`}
          style={[styles.tableCell, cellStyle, index === 0 && styles.synergicSerialCell, index === 1 && styles.synergicArrowNameCell, header && styles.tableHeadCell, index === cells.length - 1 && styles.lastCell]}
          numberOfLines={3}
          adjustsFontSizeToFit
          minimumFontScale={0.58}
        >
          {cell}
        </Text>
      ))}
    </View>
  );
}

function RelationshipRow({ cells, header = false }: { cells: string[]; header?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.relationshipRow}>
      {cells.map((cell, index) => (
        <Text
          key={`${cell}-${index}`}
          style={[
            styles.relationshipCell,
            index === 0 && styles.relationshipParticularCell,
            (index === 1 || index === 2) && styles.relationshipGridCell,
            index === 3 && styles.relationshipRelationCell,
            header && styles.relationshipHeadCell,
            !header && index === 3 && styles.relationshipRelationText
          ]}
          numberOfLines={index === 0 ? 3 : 2}
          adjustsFontSizeToFit
          minimumFontScale={0.58}
        >
          {cell}
        </Text>
      ))}
    </View>
  );
}

function formatRelation(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function buildSynergicArrowRows() {
  return [
    { index: "1.", label: "Emotional Arrow", numbers: ["3", "5", "7"] },
    { index: "2.", label: "Practical Arrow", numbers: ["8", "1", "6"] },
    { index: "3.", label: "Thought Arrow", numbers: ["4", "9", "2"] },
    { index: "4.", label: "Top To Bottom Arrow", numbers: ["4", "3", "8"] },
    { index: "5.", label: "Determination Arrow", numbers: ["9", "5", "1"] },
    { index: "6.", label: "Top To Bottom Arrow", numbers: ["2", "7", "6"] },
    { index: "7.", label: "Left To Right Corner Arrow", numbers: ["4", "5", "6"] },
    { index: "8.", label: "Right To Left Corner Arrow", numbers: ["2", "5", "8"] }
  ];
}

function buildCompletedSynergicArrowRows(counts: Record<string, number>) {
  const completedRows = buildSynergicArrowRows()
    .filter((arrow) => isArrowCompleted(arrow.numbers, counts))
    .map((arrow, index) => ({ index: `${index + 1}.`, label: arrow.label }));

  return completedRows.length ? completedRows : [{ index: "-", label: "-" }];
}

function countCompletedArrows(counts: Record<string, number>) {
  return buildSynergicArrowRows().filter((arrow) => isArrowCompleted(arrow.numbers, counts)).length;
}

function getComplementaryNumbers(data: CompatibilityGridResponse | null | undefined) {
  return {
    aToB: getNumbersSharedToMissing(data?.personA, data?.personB),
    bToA: getNumbersSharedToMissing(data?.personB, data?.personA)
  };
}

function getNumbersSharedToMissing(source?: LoShuGridResponse, target?: LoShuGridResponse) {
  const sourceCounts = getNumberCounts(source);
  const targetMissing = new Set(getMissingNumbers(target));
  return Array.from({ length: 9 }, (_, index) => String(index + 1)).filter((number) => targetMissing.has(number) && Number(sourceCounts[number] || 0) > 0);
}

function getMissingNumbers(person?: LoShuGridResponse) {
  if (person?.missingNumbers?.length) return person.missingNumbers.map(String);
  const counts = getNumberCounts(person);
  return Array.from({ length: 9 }, (_, index) => String(index + 1)).filter((number) => Number(counts[number] || 0) <= 0);
}

function getNumberCounts(person?: LoShuGridResponse) {
  if (person?.counts) return person.counts;
  const rows = buildGridRows(person?.grid);
  return rows.reduce<Record<string, number>>((counts, row) => {
    row.forEach((cell) => {
      String(cell || "").match(/\d/g)?.forEach((number) => {
        counts[number] = (counts[number] || 0) + 1;
      });
    });
    return counts;
  }, {});
}

function formatNumberList(values: string[]) {
  return values.length ? values.join(" ") : "-";
}

function isArrowCompleted(numbers: string[], counts: Record<string, number>) {
  return numbers.every((number) => Number(counts[number] || 0) > 0);
}

function getSynergicArrowCounts(data: CompatibilityGridResponse | null | undefined) {
  const rows = buildGridRows(data?.mixedGrid, data?.mixedCounts);
  const positions = [defaultGrid.topRow, defaultGrid.middleRow, defaultGrid.bottomRow];

  return rows.reduce<Record<string, number>>((counts, row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      const number = positions[rowIndex]?.[colIndex];
      if (!number) return;
      const text = String(cell || "");
      counts[number] = (text.match(new RegExp(number, "g")) || []).length;
    });
    return counts;
  }, {});
}

function buildGridRows(grid?: LoShuGridResponse["grid"], counts?: Record<string, number>) {
  const sourceRows = [grid?.topRow, grid?.middleRow, grid?.bottomRow];
  const positionRows = [defaultGrid.topRow, defaultGrid.middleRow, defaultGrid.bottomRow];

  return positionRows.map((positions, rowIndex) =>
    positions.map((position, colIndex) => {
      const apiValue = sourceRows[rowIndex]?.[colIndex];
      if (apiValue) return apiValue;
      const count = Number(counts?.[position] || 0);
      return count > 0 ? position.repeat(count) : "";
    })
  );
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
  headerTitle: { flex: 1, minWidth: 0, color: dark ? night.ink : colors.ink, fontWeight: "700", fontSize: 15, lineHeight: 19, textAlign: "center" },
  scroll: { flex: 1 },
  content: { alignSelf: "center", width: "100%", maxWidth: 420, backgroundColor: dark ? night.surface : "#ffffc9", padding: spacing.lg, paddingBottom: 104, gap: spacing.lg },
  sectionLabel: { alignSelf: "center", width: "100%", minHeight: 40, borderRadius: 5, borderWidth: 1, borderColor: dark ? night.border : "#39a853", backgroundColor: dark ? night.positive : "#bff2c6", alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.md, paddingVertical: 6 },
  sectionLabelText: { width: "100%", color: dark ? night.green : "#145c24", fontSize: 18, lineHeight: 28, fontWeight: "900", textAlign: "center", writingDirection: "ltr", includeFontPadding: true },
  reportBlock: { borderRadius: 8, backgroundColor: dark ? night.surface : "#fff", padding: spacing.md, gap: spacing.md, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  blockTitle: { color: dark ? night.ink : "#111", fontSize: 14, lineHeight: 18, fontWeight: "900", textAlign: "center" },
  numberGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  numberCard: { width: "48.5%", minHeight: 72, borderWidth: 1.2, borderColor: dark ? night.border : "#39a853", borderRadius: 7, backgroundColor: dark ? night.surface : "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 5, paddingVertical: 6 },
  numberLabel: { color: dark ? night.muted : "#777", fontSize: 10, lineHeight: 13, fontWeight: "900", textAlign: "center" },
  numberValue: { color: dark ? night.green : "#136a28", fontSize: 20, lineHeight: 24, fontWeight: "900", textAlign: "center" },
  numberNote: { color: dark ? night.muted : "#777", fontSize: 8, lineHeight: 11, fontWeight: "700", textAlign: "center" },
  tablePanel: { borderRadius: 8, backgroundColor: dark ? night.surface : "#fff", padding: spacing.md, gap: spacing.sm, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  tableTitle: { color: dark ? night.ink : "#111", fontSize: 14, lineHeight: 18, fontWeight: "900", textAlign: "center" },
  relationshipTable: { alignSelf: "center", width: "100%", borderTopWidth: 1, borderLeftWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.surface : "#fff" },
  relationshipTitle: { minHeight: 30, textAlign: "center", textAlignVertical: "center", borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#111", color: dark ? night.ink : "#111", fontSize: 16, lineHeight: 19, fontWeight: "900", paddingHorizontal: 5, paddingVertical: 6 },
  relationshipRow: { flexDirection: "row", minHeight: 41 },
  relationshipCell: { textAlign: "center", textAlignVertical: "center", borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#111", color: dark ? night.ink : "#111", fontSize: 13, lineHeight: 16, fontWeight: "900", paddingHorizontal: 4, paddingVertical: 6 },
  relationshipHeadCell: { color: dark ? night.ink : "#111", fontSize: 12, lineHeight: 15, fontWeight: "900" },
  relationshipParticularCell: { flex: 1.85 },
  relationshipGridCell: { flex: 0.58 },
  relationshipRelationCell: { flex: 0.95 },
  relationshipRelationText: { color: dark ? night.danger : "#d71920" },
  redTableTitle: { borderWidth: 1, borderColor: dark ? night.border : "#f2b7b7", backgroundColor: dark ? night.negative : "#ffc6d9", color: dark ? night.ink : "#111", fontSize: 15, lineHeight: 19, fontWeight: "900", textAlign: "center", paddingHorizontal: 6, paddingVertical: 7 },
  table: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.surface : "#fff" },
  synergicArrowTable: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.surface : "#fff" },
  tableRow: { flexDirection: "row", minHeight: 41 },
  tableHeader: { backgroundColor: dark ? night.surface : "#fff" },
  tableCell: { flex: 1, textAlign: "center", textAlignVertical: "center", borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#111", color: dark ? night.ink : "#111", fontSize: 14, lineHeight: 18, fontWeight: "900", paddingHorizontal: 5, paddingVertical: 6 },
  synergicArrowCell: { fontSize: 14, lineHeight: 18 },
  synergicSerialCell: { flex: 0.55 },
  synergicArrowNameCell: { flex: 1.45 },
  tableHeadCell: { color: dark ? night.ink : "#111", fontSize: 13, lineHeight: 16, fontWeight: "900" },
  lastCell: { borderRightWidth: 1 },
  infoTable: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.surface : "#fff" },
  infoRow: { minHeight: 32, flexDirection: "row" },
  lastRow: {},
  infoLabel: { flex: 0.75, textAlign: "center", textAlignVertical: "center", borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.surface : "#fff", color: dark ? night.ink : "#111", fontSize: 11, lineHeight: 14, fontWeight: "900", paddingHorizontal: 4, paddingVertical: 5 },
  infoValue: { flex: 1.25, textAlign: "center", textAlignVertical: "center", borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#111", color: dark ? night.ink : "#111", fontSize: 12, lineHeight: 15, fontWeight: "800", paddingHorizontal: 4, paddingVertical: 5 },
  analysisTitle: { minHeight: 46, textAlign: "center", textAlignVertical: "center", borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.negative : "#ffc6d9", color: dark ? night.ink : "#111", fontSize: 16, lineHeight: 20, fontWeight: "900", paddingHorizontal: 8, paddingVertical: 8 },
  analysisLabel: { flex: 1.65, fontSize: 14, lineHeight: 17, paddingVertical: 7 },
  analysisValue: { flex: 0.85, fontSize: 15, lineHeight: 19, fontWeight: "900", paddingVertical: 7 },
  countGrid: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: dark ? night.border : "#111", backgroundColor: dark ? night.surface : "#fff" },
  borderlessAnalysisTitle: { borderWidth: 0 },
  borderlessCountGrid: { backgroundColor: dark ? night.surface : "#fff" },
  borderlessInfoCell: { borderRightWidth: 0, borderBottomWidth: 0 },
  gridShadowWrap: {
    alignSelf: "center",
    width: 204,
    height: 138,
    shadowColor: "#777",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 3
  },
  gridTableEmphasized: { marginVertical: spacing.sm },
  gridTable: {
    width: 204,
    height: 138,
    borderWidth: 1,
    borderColor: dark ? night.border : "#d7d7d7",
    backgroundColor: dark ? night.surface : "#fff",
    overflow: "hidden"
  },
  gridRow: { height: 45.33, flexDirection: "row" },
  gridCell: {
    width: 67.33,
    height: 45.33,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: dark ? night.border : "#d7d7d7",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: dark ? night.surface : "#fff",
    paddingHorizontal: 3
  },
  gridLastColumn: { borderRightWidth: 0 },
  gridLastRow: { borderBottomWidth: 0 },
  gridCellText: { width: "100%", color: dark ? night.blue : "#064b82", fontSize: 13, lineHeight: 17, fontWeight: "900", textAlign: "center" },
  gridCellEmphasizedText: { color: dark ? night.danger : "#d71920" },
  validation: { color: dark ? night.danger : colors.danger, fontSize: 12, fontWeight: "800", lineHeight: 17 }
}));
