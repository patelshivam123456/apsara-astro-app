import { useTheme } from "react-native-paper";
import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useFeatureAccess } from "@/components/SubscriptionGate";
import { useEffect, useMemo, useState } from "react";
import { Alert, Animated, Platform, Pressable, StyleSheet } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { Asset } from "expo-asset";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getNumerologyPdf, NumerologyPayload } from "@/services/numerology.service";

export type NumerologyExportRow = (string | number | undefined | null)[];

export type NumerologyExportSection = {
  title: string;
  rows: NumerologyExportRow[];
  layout?: "normal" | "wide";
  variant?: "normal" | "intro" | "loShuGrid" | "summary" | "summaryTwoColumn" | "detailButton" | "effects" | "reading" | "details" | "count" | "splitPanel" | "soul" | "repetitionEffects" | "loShuArrows" | "compatibilityPage";
};

export type NumerologyExportCover = {
  name: string;
  dateOfBirth: string;
  secondName?: string;
};

type NumerologyExportButtonProps = {
  fileName: string;
  title: string;
  sections: NumerologyExportSection[] | (() => Promise<NumerologyExportSection[]>);
  fixed?: boolean;
  blink?: boolean;
  serverPdfPayload?: NumerologyPayload;
  coverPage?: NumerologyExportCover;
};

export function NumerologyExportButton({ blink, fileName, fixed, sections, title, serverPdfPayload, coverPage }: NumerologyExportButtonProps) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { language, t } = useTranslation();
  const requireFeature = useFeatureAccess();
  const [exporting, setExporting] = useState(false);
  const pulse = useMemo(() => new Animated.Value(1), []);

  useEffect(() => {
    if (!blink) {
      pulse.setValue(1);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.42, duration: 620, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 620, useNativeDriver: true })
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [blink, pulse]);

  const exportReport = async () => {
    try {
      setExporting(true);
      if (!(await requireFeature("numerology"))) return;
      const safeBaseName = fileName.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "numerology-report";
      if (serverPdfPayload) {
        const response = await getNumerologyPdf(serverPdfPayload, language);
        if (Platform.OS === "web") {
          const blob = new Blob([response], { type: "application/pdf" });
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `${safeBaseName}.pdf`;
          anchor.click();
          URL.revokeObjectURL(url);
          return;
        }
        const base64 = arrayBufferToBase64(response);
        const pdfUri = `${FileSystem.cacheDirectory}${safeBaseName}.pdf`;
        await FileSystem.writeAsStringAsync(pdfUri, base64, { encoding: FileSystem.EncodingType.Base64 });
        if (Platform.OS === "android") {
          const downloaded = await saveBase64PdfToDownloads(base64, `${safeBaseName}.pdf`);
          if (downloaded) {
            Alert.alert(t("Download PDF"), t("PDF downloaded successfully."));
            return;
          }
        }
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(pdfUri, { dialogTitle: t("Download PDF"), mimeType: "application/pdf", UTI: "com.adobe.pdf" });
        } else {
          Alert.alert(t("Download PDF"), t("PDF generated successfully."));
        }
        return;
      }
      const resolvedSections = typeof sections === "function" ? await sections() : sections;
      const coverImages = coverPage ? await loadCoverImages() : undefined;
      const html = buildPdfHtml(title, resolvedSections, coverPage, coverImages);
      const compactHtml = buildCompactPdfHtml(title, resolvedSections, coverPage, coverImages);
      const hasWideSection = resolvedSections.some((section) => section.layout === "wide");

      if (Platform.OS === "web") {
        await Print.printAsync({ html });
        return;
      }

      const pdf = await printPdfFile(html, hasWideSection, compactHtml, Boolean(coverPage));

      if (Platform.OS === "android") {
        const downloaded = await saveAndroidPdfToDownloads({
          compactHtml,
          fallbackUri: pdf.uri,
          fileName: `${safeBaseName}.pdf`,
          hasWideSection,
          html
        });
        if (downloaded) {
          Alert.alert(t("Download PDF"), t("PDF downloaded successfully."));
          return;
        }
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdf.uri, {
          dialogTitle: t("Download PDF"),
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf"
        });
      } else {
        Alert.alert(t("Download PDF"), t("PDF generated successfully."));
      }
    } catch (err) {
      console.error("Unable to download PDF file", err);
      Alert.alert(t("Download PDF"), t("Unable to download PDF file."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Animated.View style={fixed && styles.fixedWrap}>
      <Pressable style={[styles.button, fixed && styles.fixedButton, exporting && styles.buttonDisabled]} onPress={exportReport} disabled={exporting}>
        <MaterialCommunityIcons name="file-pdf-box" size={21} color={dark ? night.green : "#145c24"} />
        <Animated.Text style={[styles.buttonText, blink && { opacity: pulse }]}>{exporting ? t("Downloading") : t("Download PDF")}</Animated.Text>
      </Pressable>
    </Animated.View>
  );
}

async function loadCoverImages() {
  const [ganesh, mantra, watermark] = await Promise.all([
    loadBundledPng(require("../../assets/numerology-ganesh-mark.png")),
    loadBundledPng(require("../../assets/numerology-ganesh-mantra.png")),
    loadBundledPng(require("../../assets/apsra-astro-logo.png"))
  ]);
  return { ganesh, mantra, watermark };
}

async function loadBundledPng(moduleId: number) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  if (Platform.OS === "web") return asset.uri;
  if (!asset.localUri) throw new Error("Unable to load numerology cover image");
  const base64 = await FileSystem.readAsStringAsync(asset.localUri, { encoding: FileSystem.EncodingType.Base64 });
  return `data:image/png;base64,${base64}`;
}

function renderCoverPage(coverPage: NumerologyExportCover, images: Awaited<ReturnType<typeof loadCoverImages>>) {
  return `<section class="cover-page">
    <div class="cover-frame"></div>
    <img class="cover-watermark" src="${images.watermark}" />
    <img class="cover-ganesh" src="${images.ganesh}" />
    <img class="cover-mantra" src="${images.mantra}" />
    <div class="cover-services">PERSONALIZED ASTROLOGY SERVICES</div>
    <div class="cover-rule"></div>
    <div class="cover-report-title">NUMEROLOGY REPORT</div>
    <div class="cover-brand">APSRA ASTRO ☼</div>
    <div class="cover-name">${escapeHtml(coverPage.name)}</div>
    ${coverPage.secondName ? `<div class="cover-second-name">with ${escapeHtml(coverPage.secondName)}</div>` : ""}
    <div class="cover-dob">Date of birth: <strong>${escapeHtml(coverPage.dateOfBirth)}</strong></div>
  </section>`;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let encoded = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    encoded += alphabet[first >> 2];
    encoded += alphabet[((first & 3) << 4) | ((second ?? 0) >> 4)];
    encoded += second === undefined ? "=" : alphabet[((second & 15) << 2) | ((third ?? 0) >> 6)];
    encoded += third === undefined ? "=" : alphabet[third & 63];
  }
  return encoded;
}

async function saveBase64PdfToDownloads(base64: string, fileName: string) {
  const initialUri = FileSystem.StorageAccessFramework.getUriForDirectoryInRoot("Download");
  const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri);
  if (!permissions.granted) return false;
  const destinationUri = await FileSystem.StorageAccessFramework.createFileAsync(permissions.directoryUri, fileName, "application/pdf");
  await FileSystem.StorageAccessFramework.writeAsStringAsync(destinationUri, base64, { encoding: FileSystem.EncodingType.Base64 });
  return true;
}

async function saveAndroidPdfToDownloads({
  compactHtml,
  fallbackUri,
  fileName,
  hasWideSection,
  html
}: {
  compactHtml: string;
  fallbackUri: string;
  fileName: string;
  hasWideSection: boolean;
  html: string;
}) {
  const initialUri = FileSystem.StorageAccessFramework.getUriForDirectoryInRoot("Download");
  const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri);
  if (!permissions.granted) return false;

  try {
    const pdfBase64 = await getPdfBase64({ compactHtml, fallbackUri, hasWideSection, html });
    const destinationUri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      fileName,
      "application/pdf"
    );
    await FileSystem.StorageAccessFramework.writeAsStringAsync(destinationUri, pdfBase64, {
      encoding: FileSystem.EncodingType.Base64
    });
    return true;
  } catch (err) {
    console.warn("Unable to save PDF directly to Downloads; falling back to share sheet", err);
    return false;
  }
}

async function getPdfBase64({
  compactHtml,
  fallbackUri,
  hasWideSection,
  html
}: {
  compactHtml: string;
  fallbackUri: string;
  hasWideSection: boolean;
  html: string;
}) {
  try {
    return await FileSystem.readAsStringAsync(fallbackUri, {
      encoding: FileSystem.EncodingType.Base64
    });
  } catch (err) {
    console.warn("Unable to read printed PDF file; regenerating PDF as base64", err);
  }

  try {
    const pdf = await Print.printToFileAsync({
      html,
      base64: true,
      width: hasWideSection ? 792 : 612,
      height: hasWideSection ? 612 : 792,
      margins: { top: 24, right: 24, bottom: 24, left: 24 }
    });
    if (pdf.base64) return pdf.base64;
  } catch (err) {
    console.warn("Unable to regenerate designed PDF as base64; trying compact PDF", err);
  }

  const compactPdf = await Print.printToFileAsync({ html: compactHtml, base64: true });
  if (!compactPdf.base64) throw new Error("PDF base64 output is empty");
  return compactPdf.base64;
}

async function printPdfFile(html: string, hasWideSection: boolean, fallbackHtml: string, hasCover = false) {
  try {
    return await Print.printToFileAsync(hasCover
      ? { html }
      : {
          html,
          width: hasWideSection ? 792 : 612,
          height: hasWideSection ? 612 : 792,
          margins: { top: 24, right: 24, bottom: 24, left: 24 }
        });
  } catch (err) {
    console.warn("Retrying PDF generation with default print options", err);
    try {
      return await Print.printToFileAsync({ html });
    } catch (fallbackErr) {
      console.warn("Retrying PDF generation with compact HTML", fallbackErr);
      return Print.printToFileAsync({ html: fallbackHtml });
    }
  }
}

function buildPdfHtml(
  title: string,
  sections: NumerologyExportSection[],
  coverPage?: NumerologyExportCover,
  coverImages?: Awaited<ReturnType<typeof loadCoverImages>>
) {
  const hasWideSection = sections.some((section) => section.layout === "wide");
  const body = sections.map(renderSection).join("");
  const cover = coverPage && coverImages ? renderCoverPage(coverPage, coverImages) : "";

  return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page { margin: 24px; ${hasWideSection ? "size: landscape;" : ""} }
        ${cover ? "@page cover { size: A4 portrait; margin: 0; }" : ""}
        * { box-sizing: border-box; }
        body {
          margin: 0;
          background: #ffffc9;
          color: #111;
          font-family: Arial, sans-serif;
        }
        .page {
          width: 100%;
          min-height: 100%;
          background: #ffffc9;
          padding: 18px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        h1 {
          margin: 0;
          border-radius: 8px;
          background: #bff2c6;
          color: #145c24;
          font-size: 24px;
          line-height: 32px;
          font-weight: 900;
          padding: 12px 16px;
        }
        .cover-page {
          page: cover;
          position: relative;
          width: 210mm;
          height: 297mm;
          margin: 0;
          overflow: hidden;
          background: #fff;
          page-break-after: always;
          break-after: page;
          color: #094e6a;
        }
        .cover-frame {
          position: absolute;
          inset: 14mm;
          border: 0.7px solid #34704e;
        }
        .cover-watermark {
          position: absolute;
          width: 82mm;
          height: 74mm;
          object-fit: contain;
          opacity: 0.06;
          left: 50%;
          top: 102mm;
          transform: translateX(-50%);
        }
        .cover-ganesh {
          position: absolute;
          width: 48mm;
          height: 46mm;
          object-fit: contain;
          left: 50%;
          top: 46mm;
          transform: translateX(-50%);
        }
        .cover-mantra {
          position: absolute;
          width: 38mm;
          height: 6mm;
          left: 50%;
          top: 94mm;
          transform: translateX(-50%);
        }
        .cover-services {
          position: absolute;
          top: 106mm;
          left: 0;
          width: 100%;
          text-align: center;
          color: #094e6a;
          font-size: 8pt;
          font-weight: 800;
          letter-spacing: 1.3px;
        }
        .cover-rule {
          position: absolute;
          top: 117mm;
          left: 19mm;
          right: 19mm;
          border-top: 0.8px solid #d8a84a;
        }
        .cover-report-title {
          position: absolute;
          top: 131mm;
          left: 0;
          width: 100%;
          text-align: center;
          color: #009948;
          font-size: 22pt;
          line-height: 1.2;
          font-weight: 900;
        }
        .cover-brand {
          position: absolute;
          top: 154mm;
          left: 0;
          width: 100%;
          text-align: center;
          color: #ffefe0;
          font-size: 28pt;
          font-weight: 900;
          letter-spacing: 2px;
        }
        .cover-name {
          position: absolute;
          top: 156mm;
          left: 18mm;
          right: 18mm;
          text-align: center;
          color: #f47c00;
          font-family: Georgia, serif;
          font-size: 20pt;
          font-weight: 800;
        }
        .cover-second-name {
          position: absolute;
          top: 164mm;
          left: 18mm;
          right: 18mm;
          text-align: center;
          color: #f47c00;
          font-size: 10pt;
          font-weight: 700;
        }
        .cover-dob {
          position: absolute;
          top: ${coverPage?.secondName ? "172mm" : "168mm"};
          left: 18mm;
          right: 18mm;
          text-align: center;
          color: #094e6a;
          font-size: 8pt;
        }
        .card {
          border-radius: 8px;
          background: #fff;
          padding: 12px;
          break-inside: auto;
          page-break-inside: auto;
        }
        .card table {
          page-break-inside: auto;
        }
        tr {
          break-inside: auto;
          page-break-inside: auto;
        }
        h2 {
          margin: 0 0 10px;
          border-radius: 6px;
          background: #bff2c6;
          color: #145c24;
          font-size: 18px;
          line-height: 24px;
          font-weight: 900;
          padding: 8px 10px;
        }
        table {
          border-collapse: collapse;
          width: 100%;
          background: #fff;
        }
        th, td {
          border: 1px solid #111;
          padding: 7px;
          text-align: center;
          vertical-align: middle;
          font-size: 12px;
          line-height: 16px;
        }
        th {
          background: #ffcf28;
          color: #111;
          font-weight: 900;
        }
        td {
          font-weight: 700;
        }
        .intro-card {
          background: #f8fff6;
          border: 0;
        }
        .intro-title {
          border-radius: 6px;
          background: #bff2c6;
          color: #145c24;
          font-size: 18px;
          line-height: 26px;
          font-weight: 900;
          padding: 8px 12px;
        }
        .intro-text {
          color: #243727;
          font-size: 15px;
          line-height: 24px;
          font-weight: 800;
          margin-top: 10px;
        }
        .loshu-grid {
          width: 204px;
          margin: 0 auto;
          border-radius: 10px;
          background: #fff;
          padding: 6px;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 4px;
        }
        .loshu-cell {
          min-height: 46px;
          border-radius: 7px;
          background: #f8fff6;
          color: #111;
          font-size: 18px;
          line-height: 46px;
          font-weight: 900;
          text-align: center;
        }
        .summary-grid,
        .year-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
        }
        .summary-grid.two-column {
          grid-template-columns: repeat(2, 1fr);
        }
        .number-card {
          min-height: 82px;
          border-radius: 8px;
          border: 2px solid #68ad62;
          background: #fff;
          padding: 8px 6px;
          text-align: center;
        }
        .number-label {
          color: #777;
          font-size: 11px;
          line-height: 16px;
          font-weight: 900;
        }
        .number-value {
          color: #136a28;
          font-size: 24px;
          line-height: 30px;
          font-weight: 900;
        }
        .number-note {
          color: #777;
          font-size: 10px;
          line-height: 14px;
          font-weight: 800;
        }
        .detail-button {
          min-height: 64px;
          border-radius: 10px;
          border: 1.5px solid #32b248;
          background: #f8fff6;
          padding: 12px 14px;
          display: flex;
          justify-content: center;
        }
        .detail-button-title {
          color: #0b5719;
          font-size: 15px;
          line-height: 20px;
          font-weight: 900;
        }
        .detail-button-subtitle {
          color: #36543a;
          font-size: 12px;
          line-height: 16px;
          font-weight: 800;
          margin-top: 3px;
        }
        .arrow-card {
          border-radius: 8px;
          border: 1.5px solid #39a853;
          background: #fffde5;
          padding: 10px;
        }
        .arrow-item {
          border: 1px solid #8dcc83;
          border-radius: 6px;
          background: #fff;
          overflow: hidden;
          margin-top: 8px;
        }
        .arrow-item:first-child {
          margin-top: 0;
        }
        .arrow-status {
          min-height: 34px;
          background: #f3ffd7;
          border-bottom: 1px solid #d6dfc9;
          color: #145c24;
          display: flex;
          justify-content: space-between;
          gap: 18px;
          font-size: 14px;
          line-height: 18px;
          font-weight: 900;
          padding: 8px 10px;
        }
        .arrow-status-main {
          text-align: left;
        }
        .arrow-status-percent {
          text-align: right;
          white-space: nowrap;
        }
        .arrow-prediction {
          color: #111;
          font-size: 12px;
          line-height: 19px;
          font-weight: 700;
          padding: 8px 10px;
        }
        .effects-card {
          background: #fffde5;
        }
        .repetition-card {
          border: 1.5px solid #b5d7ff;
          background: #eaf5ff;
        }
        .repetition-hero {
          display: grid;
          grid-template-columns: 1fr 132px;
          gap: 14px;
          align-items: center;
        }
        .repetition-kicker {
          color: #1167df;
          font-size: 15px;
          line-height: 20px;
          font-weight: 900;
        }
        .repetition-title {
          color: #061b4f;
          font-size: 24px;
          line-height: 30px;
          font-weight: 900;
          margin-top: 3px;
        }
        .repetition-grid {
          width: 132px;
          height: 132px;
          border-radius: 8px;
          background: #fff;
          padding: 5px;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 3px;
        }
        .repetition-cell {
          border: 1px solid #edf2ff;
          border-radius: 5px;
          background: #d8ecff;
          color: #061b4f;
          font-size: 16px;
          line-height: 29px;
          font-weight: 900;
          text-align: center;
          overflow: hidden;
        }
        .repetition-cell.missing {
          background: #f1f1f1;
          color: #777;
          font-size: 13px;
          line-height: 16px;
          padding-top: 4px;
        }
        .repetition-cell.many {
          color: #d71920;
        }
        .repetition-missing-label {
          display: block;
          font-size: 7px;
          line-height: 9px;
          font-weight: 900;
        }
        .repetition-effects {
          margin-top: 12px;
        }
        .repetition-effect {
          min-height: 72px;
          border-radius: 8px;
          background: #fff;
          padding: 10px 12px;
          margin-top: 8px;
        }
        .repetition-effect-title {
          color: #061b4f;
          font-size: 17px;
          line-height: 22px;
          font-weight: 900;
        }
        .repetition-effect-text {
          color: #111;
          font-size: 13px;
          line-height: 20px;
          margin-top: 5px;
        }
        .repetition-note {
          color: #111;
          font-size: 12px;
          line-height: 18px;
          font-weight: 700;
          margin-top: 10px;
        }
        .effect-panel {
          min-height: 84px;
          border-radius: 8px;
          background: #fff;
          padding: 10px 12px;
          margin-top: 8px;
        }
        .effect-title {
          font-size: 20px;
          line-height: 26px;
          font-weight: 900;
        }
        .effect-text {
          color: #111;
          font-size: 13px;
          line-height: 20px;
          margin-top: 4px;
        }
        .reading-card {
          border: 2px solid #0d3440;
          background: #fffde5;
          box-shadow: none;
        }
        .reading-line,
        .detail-point {
          color: #111;
          font-family: serif;
          font-size: 14px;
          line-height: 21px;
          font-weight: 700;
        }
        .detail-summary {
          border-radius: 7px;
          border: 1px solid #39a853;
          background: #fff;
          padding: 10px 12px;
        }
        .detail-summary-number {
          color: #145c24;
          font-size: 18px;
          line-height: 28px;
          font-weight: 900;
        }
        .detail-summary-text {
          color: #111;
          font-size: 13px;
          line-height: 20px;
          font-weight: 700;
        }
        .detail-section {
          border: 1px solid #39d34a;
          border-radius: 7px;
          background: #fff;
          padding: 8px;
          margin-top: 10px;
        }
        .detail-heading {
          border: 1px solid #39d34a;
          border-radius: 5px;
          background: #c9f6c6;
          color: #075416;
          font-size: 16px;
          line-height: 22px;
          font-weight: 900;
          text-align: center;
          padding: 6px;
          margin-bottom: 6px;
        }
        .detail-point {
          margin: 2px 0;
        }
        .count-card {
          border-radius: 8px;
          background: #fff;
          padding: 0;
          overflow: hidden;
        }
        .count-title {
          color: #145c24;
          font-size: 14px;
          line-height: 18px;
          font-weight: 700;
          padding: 8px 12px;
          border-bottom: 1px solid #e1e1e1;
        }
        .count-row {
          display: grid;
          grid-template-columns: repeat(9, 1fr);
          min-height: 54px;
        }
        .count-item {
          text-align: center;
          padding: 7px 4px;
          border-right: 1px solid #e1e1e1;
        }
        .count-item:last-child {
          border-right: 0;
        }
        .count-number {
          color: #777;
          font-size: 13px;
          line-height: 15px;
          font-weight: 600;
        }
        .count-value {
          color: #136a28;
          font-size: 13px;
          line-height: 21px;
          font-weight: 600;
          margin-top: 2px;
        }
        .split-card,
        .soul-card {
          border-radius: 8px;
          background: #fff;
          padding: 0;
          overflow: hidden;
        }
        .split-row,
        .soul-row {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          min-height: 46px;
        }
        .split-cell,
        .soul-cell {
          text-align: center;
          padding: 9px 8px;
          border-right: 1px solid #d6d6d6;
          border-bottom: 1px solid #d6d6d6;
        }
        .split-cell:last-child,
        .soul-cell:last-child {
          border-right: 0;
        }
        .split-label,
        .soul-label {
          color: #000;
          font-size: 14px;
          line-height: 17px;
          font-weight: 700;
        }
        .split-value,
        .soul-value {
          color: #000;
          font-size: 13px;
          line-height: 17px;
          font-weight: 600;
          margin-top: 4px;
        }
        .wide-table {
          table-layout: fixed;
        }
        .wide-table th,
        .wide-table td {
          padding: 4px 3px;
          font-size: 9px;
          line-height: 12px;
          overflow-wrap: anywhere;
          word-break: break-word;
        }
        .compat-page {
          background: #ffffc9;
          box-shadow: none;
          padding: 0;
        }
        .compat-block {
          border-radius: 8px;
          background: #fff;
          padding: 12px;
          margin-top: 14px;
          break-inside: auto;
          page-break-inside: auto;
        }
        .compat-heading {
          min-height: 40px;
          border: 1px solid #39a853;
          border-radius: 5px;
          background: #bff2c6;
          color: #145c24;
          font-size: 18px;
          line-height: 26px;
          font-weight: 900;
          padding: 7px 12px;
          margin-bottom: 12px;
        }
        .compat-subtitle {
          color: #111;
          font-size: 16px;
          line-height: 22px;
          font-weight: 900;
          text-align: center;
          margin-bottom: 10px;
        }
        .compat-info td {
          color: #111;
          background: #fff;
          font-size: 12px;
          line-height: 16px;
          font-weight: 900;
        }
        .compat-grid {
          width: 204px;
          height: 138px;
          margin: 18px auto;
          border: 1px solid #d7d7d7;
          background: #fff;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
        }
        .compat-grid-cell {
          border-right: 1px solid #d7d7d7;
          border-bottom: 1px solid #d7d7d7;
          color: #064b82;
          font-size: 14px;
          line-height: 45px;
          font-weight: 900;
          text-align: center;
          overflow: hidden;
        }
        .compat-grid-cell:nth-child(3n) {
          border-right: 0;
        }
        .compat-grid-cell:nth-child(n+7) {
          border-bottom: 0;
        }
        .compat-grid-cell.red {
          color: #d71920;
        }
        .compat-number-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 10px;
        }
        .compat-number-card {
          min-height: 76px;
          border: 1.2px solid #39a853;
          border-radius: 7px;
          background: #fff;
          padding: 8px;
          text-align: center;
        }
        .compat-number-label {
          color: #777;
          font-size: 11px;
          line-height: 14px;
          font-weight: 900;
        }
        .compat-number-value {
          color: #136a28;
          font-size: 22px;
          line-height: 28px;
          font-weight: 900;
        }
        .compat-number-note {
          color: #777;
          font-size: 9px;
          line-height: 12px;
          font-weight: 700;
        }
        .compat-relation-title {
          border-right: 1px solid #111;
          border-bottom: 1px solid #111;
          color: #111;
          font-size: 11px;
          line-height: 16px;
          font-weight: 900;
          text-align: center;
          padding: 4px;
        }
        .compat-relation {
          border-top: 1px solid #111;
          border-left: 1px solid #111;
        }
        .compat-relation th,
        .compat-relation td {
          background: #fff;
          color: #111;
          font-size: 11px;
          line-height: 15px;
          font-weight: 900;
          padding: 5px 4px;
        }
        .compat-relation td:last-child {
          color: #d71920;
        }
        .compat-red-title {
          border: 1px solid #f2b7b7;
          color: #d71920;
          background: #fff;
          font-size: 14px;
          line-height: 18px;
          font-weight: 900;
          padding: 6px;
          margin: 10px 0 8px;
        }
      </style>
    </head>
    <body>
      ${cover}
      <main class="page">
        <h1>${escapeHtml(title)}</h1>
        ${body}
      </main>
    </body>
  </html>`;
}

function buildCompactPdfHtml(
  title: string,
  sections: NumerologyExportSection[],
  coverPage?: NumerologyExportCover,
  coverImages?: Awaited<ReturnType<typeof loadCoverImages>>
) {
  const body = sections.map(renderCompactSection).join("");
  const cover = coverPage && coverImages ? renderCoverPage(coverPage, coverImages) : "";

  return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page { margin: 18px; }
        ${cover ? "@page cover { size: A4 portrait; margin: 0; }" : ""}
        * { box-sizing: border-box; }
        body {
          margin: 0;
          color: #111;
          font-family: Arial, sans-serif;
          background: #fff;
        }
        h1 {
          margin: 0 0 12px;
          color: #145c24;
          font-size: 22px;
          line-height: 28px;
          font-weight: 900;
        }
        .cover-page {
          page: cover; position: relative; width: 210mm; height: 297mm; margin: 0;
          overflow: hidden; background: #fff; page-break-after: always; break-after: page; color: #094e6a;
        }
        .cover-frame { position: absolute; inset: 14mm; border: 0.7px solid #34704e; }
        .cover-watermark { position: absolute; width: 82mm; height: 74mm; object-fit: contain; opacity: 0.06; left: 50%; top: 102mm; transform: translateX(-50%); }
        .cover-ganesh { position: absolute; width: 48mm; height: 46mm; object-fit: contain; left: 50%; top: 46mm; transform: translateX(-50%); }
        .cover-mantra { position: absolute; width: 38mm; height: 6mm; left: 50%; top: 94mm; transform: translateX(-50%); }
        .cover-services { position: absolute; top: 106mm; left: 0; width: 100%; text-align: center; color: #094e6a; font-size: 8pt; font-weight: 800; letter-spacing: 1.3px; }
        .cover-rule { position: absolute; top: 117mm; left: 19mm; right: 19mm; border-top: 0.8px solid #d8a84a; }
        .cover-report-title { position: absolute; top: 131mm; left: 0; width: 100%; text-align: center; color: #009948; font-size: 22pt; line-height: 1.2; font-weight: 900; }
        .cover-brand { position: absolute; top: 154mm; left: 0; width: 100%; text-align: center; color: #ffefe0; font-size: 28pt; font-weight: 900; letter-spacing: 2px; }
        .cover-name { position: absolute; top: 156mm; left: 18mm; right: 18mm; text-align: center; color: #f47c00; font-family: Georgia, serif; font-size: 20pt; font-weight: 800; }
        .cover-second-name { position: absolute; top: 164mm; left: 18mm; right: 18mm; text-align: center; color: #f47c00; font-size: 10pt; font-weight: 700; }
        .cover-dob { position: absolute; top: ${coverPage?.secondName ? "172mm" : "168mm"}; left: 18mm; right: 18mm; text-align: center; color: #094e6a; font-size: 8pt; }
        h2 {
          margin: 14px 0 6px;
          color: #145c24;
          font-size: 16px;
          line-height: 21px;
          font-weight: 900;
          border-bottom: 1px solid #145c24;
          padding-bottom: 4px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 8px;
        }
        th, td {
          border: 1px solid #333;
          padding: 5px;
          text-align: center;
          vertical-align: middle;
          font-size: 10px;
          line-height: 13px;
          font-weight: 700;
        }
        th {
          background: #d8f4d1;
          font-weight: 900;
        }
      </style>
    </head>
    <body>
      ${cover}
      <h1>${escapeHtml(title)}</h1>
      ${body}
    </body>
  </html>`;
}

function renderCompactSection(section: NumerologyExportSection) {
  const rows = section.rows.length ? section.rows : [["-"]];
  return `
    <section>
      <h2>${escapeHtml(section.title)}</h2>
      <table>
        ${rows
          .map(
            (row, rowIndex) => `
              <tr>
                ${row
                  .map((cell) => {
                    const tag = rowIndex === 0 ? "th" : "td";
                    return `<${tag}>${escapeHtml(formatCell(cell))}</${tag}>`;
                  })
                  .join("")}
              </tr>`
          )
          .join("")}
      </table>
    </section>`;
}

function renderSection(section: NumerologyExportSection) {
  switch (section.variant) {
    case "intro":
      return renderIntroSection(section);
    case "loShuGrid":
      return renderLoShuGridSection(section);
    case "summary":
    case "summaryTwoColumn":
      return renderSummarySection(section);
    case "detailButton":
      return renderDetailButtonSection(section);
    case "effects":
      return renderEffectsSection(section);
    case "reading":
      return renderReadingSection(section);
    case "details":
      return renderDetailsSection(section);
    case "count":
      return renderCountSection(section);
    case "splitPanel":
      return renderSplitPanelSection(section);
    case "soul":
      return renderSoulSection(section);
    case "repetitionEffects":
      return renderRepetitionEffectsSection(section);
    case "loShuArrows":
      return renderLoShuArrowSection(section);
    case "compatibilityPage":
      return renderCompatibilityPageSection(section);
    default:
      return renderTableSection(section);
  }
}

function renderIntroSection(section: NumerologyExportSection) {
  return `
    <section class="card intro-card">
      <div class="intro-title">${escapeHtml(section.title)}</div>
      <div class="intro-text">${escapeHtml(formatCell(section.rows[0]?.[0]))}</div>
    </section>`;
}

function renderLoShuGridSection(section: NumerologyExportSection) {
  const cells = section.rows.flatMap((row) => row.slice(1));
  return `
    <section class="card">
      <h2>${escapeHtml(section.title)}</h2>
      <div class="loshu-grid">
        ${cells.map((cell) => `<div class="loshu-cell">${escapeHtml(formatCell(cell))}</div>`).join("")}
      </div>
    </section>`;
}

function renderSummarySection(section: NumerologyExportSection) {
  const twoColumn = section.variant === "summaryTwoColumn";
  return `
    <section class="summary-grid${twoColumn ? " two-column" : ""}">
      ${section.rows
        .map(
          ([label, value, note]) => `
            <div class="number-card">
              <div class="number-label">${escapeHtml(formatCell(label))}</div>
              <div class="number-value">${escapeHtml(formatCell(value))}</div>
              ${note ? `<div class="number-note">${escapeHtml(formatCell(note))}</div>` : ""}
            </div>`
        )
        .join("")}
    </section>`;
}

function renderDetailButtonSection(section: NumerologyExportSection) {
  return `
    <section class="detail-button">
      <div class="detail-button-title">${escapeHtml(formatCell(section.rows[0]?.[0]))}</div>
      <div class="detail-button-subtitle">${escapeHtml(formatCell(section.rows[1]?.[0]))}</div>
    </section>`;
}

function renderLoShuArrowSection(section: NumerologyExportSection) {
  return `
    <section class="card arrow-card">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.rows
        .map(([status, percentage, prediction]) => `
          <div class="arrow-item">
            <div class="arrow-status">
              <span class="arrow-status-main">${escapeHtml(formatCell(status))}</span>
              <span class="arrow-status-percent">${escapeHtml(formatCell(percentage))}</span>
            </div>
            <div class="arrow-prediction">• ${escapeHtml(formatCell(prediction))}</div>
          </div>`)
        .join("")}
    </section>`;
}

function renderEffectsSection(section: NumerologyExportSection) {
  return `
    <section class="card effects-card">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.rows
        .map(([label, value, color], index) => {
          if (index === 0) return `<div class="detail-summary-text">${escapeHtml(formatCell(label))}: ${escapeHtml(formatCell(value))}</div>`;
          return `
            <div class="effect-panel">
              <div class="effect-title" style="color: ${escapeHtml(formatCell(color))};">${escapeHtml(formatCell(label))}</div>
              <div class="effect-text">${escapeHtml(formatCell(value))}</div>
            </div>`;
        })
        .join("")}
    </section>`;
}

function renderReadingSection(section: NumerologyExportSection) {
  return `
    <section class="card reading-card">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.rows.map(([value]) => `<div class="reading-line">- ${escapeHtml(formatCell(value))}</div>`).join("")}
    </section>`;
}

function renderDetailsSection(section: NumerologyExportSection) {
  const [summary, ...details] = section.rows;
  return `
    <section class="card">
      <h2>${escapeHtml(section.title)}</h2>
      <div class="detail-summary">
        <div class="detail-summary-number">${escapeHtml(formatCell(summary?.[0]))}</div>
        ${summary?.[1] ? `<div class="detail-summary-text">${escapeHtml(formatCell(summary[1]))}</div>` : ""}
        ${summary?.[2] ? `<div class="detail-summary-text">${escapeHtml(formatCell(summary[2]))}</div>` : ""}
      </div>
      ${details
        .map(
          ([heading, ...points]) => `
            <div class="detail-section">
              <div class="detail-heading">${escapeHtml(formatCell(heading))}</div>
              ${points.map((point) => `<div class="detail-point">• ${escapeHtml(formatCell(point))}</div>`).join("")}
            </div>`
        )
        .join("")}
    </section>`;
}

function renderRepetitionEffectsSection(section: NumerologyExportSection) {
  const [gridCells = [], ...effects] = section.rows;
  return `
    <section class="card repetition-card">
      <div class="repetition-hero">
        <div>
          <div class="repetition-kicker">${escapeHtml(formatCell(section.rows[0]?.[9]))}</div>
          <div class="repetition-title">${escapeHtml(section.title)}</div>
        </div>
        <div class="repetition-grid">
          ${gridCells
            .slice(0, 9)
            .map((cell) => {
              const text = formatCell(cell);
              const missing = text.includes("|missing");
              const many = text.includes("|many");
              const cleanText = text.replace("|missing", "").replace("|many", "");
              return `<div class="repetition-cell${missing ? " missing" : ""}${many ? " many" : ""}">${escapeHtml(cleanText)}${missing ? `<span class="repetition-missing-label">${escapeHtml(formatCell(section.rows[0]?.[10]))}</span>` : ""}</div>`;
            })
            .join("")}
        </div>
      </div>
      <div class="repetition-effects">
        ${effects
          .map(([title, meaning, note]) => {
            if (note === "note") return `<div class="repetition-note">${escapeHtml(formatCell(meaning))}</div>`;
            return `
              <div class="repetition-effect">
                <div class="repetition-effect-title">${escapeHtml(formatCell(title))}</div>
                <div class="repetition-effect-text">${escapeHtml(formatCell(meaning))}</div>
              </div>`;
          })
          .join("")}
      </div>
    </section>`;
}

function renderCountSection(section: NumerologyExportSection) {
  return `
    <section class="card count-card">
      <div class="count-title">${escapeHtml(section.title)}</div>
      <div class="count-row">
        ${section.rows
          .map(
            ([number, value]) => `
              <div class="count-item">
                <div class="count-number">${escapeHtml(formatCell(number))}</div>
                <div class="count-value">${escapeHtml(formatCell(value))}</div>
              </div>`
          )
          .join("")}
      </div>
    </section>`;
}

function renderSplitPanelSection(section: NumerologyExportSection) {
  return `
    <section class="split-card">
      <div class="split-row">
        ${section.rows
          .map(
            ([label, value]) => `
              <div class="split-cell">
                <div class="split-label">${escapeHtml(formatCell(label))}</div>
                <div class="split-value">${escapeHtml(formatCell(value))}</div>
              </div>`
          )
          .join("")}
      </div>
    </section>`;
}

function renderSoulSection(section: NumerologyExportSection) {
  return `
    <section class="soul-card">
      ${section.rows
        .map(
          ([label, value]) => `
            <div class="soul-row">
              <div class="soul-cell soul-label">${escapeHtml(formatCell(label))}</div>
              <div class="soul-cell soul-value">${escapeHtml(formatCell(value))}</div>
            </div>`
        )
        .join("")}
    </section>`;
}

function renderTableSection(section: NumerologyExportSection) {
  return `
    <section class="card">
      <h2>${escapeHtml(section.title)}</h2>
      <table class="${section.layout === "wide" ? "wide-table" : ""}">
        ${section.rows
          .map(
            (row, rowIndex) => `
              <tr>
                ${row
                  .map((cell) => {
                    const tag = rowIndex === 0 ? "th" : "td";
                    return `<${tag}>${escapeHtml(formatCell(cell))}</${tag}>`;
                  })
                  .join("")}
              </tr>`
          )
          .join("")}
      </table>
    </section>`;
}

function renderCompatibilityPageSection(section: NumerologyExportSection) {
  return `
    <section class="compat-page">
      ${section.rows.map(renderCompatibilityRow).join("")}
    </section>`;
}

function renderCompatibilityRow(row: NumerologyExportRow) {
  const type = formatCell(row[0]);
  if (type === "heading") {
    return `<div class="compat-heading">${escapeHtml(formatCell(row[1]))}</div>`;
  }
  if (type === "person") {
    const [title, nameLabel, name, dobLabel, dob, genderLabel, gender, personalityLabel, personalityValue, personalityNote, destinyLabel, destinyValue, destinyNote, runningLabel, runningValue, runningNote, zodiacLabel, zodiacValue, zodiacNote, ...cells] = row.slice(1);
    return `
      <section class="compat-block">
        <div class="compat-subtitle">${escapeHtml(formatCell(title))}</div>
        <table class="compat-info">
          <tr><td>${escapeHtml(formatCell(nameLabel))}</td><td>${escapeHtml(formatCell(name))}</td></tr>
          <tr><td>${escapeHtml(formatCell(dobLabel))}</td><td>${escapeHtml(formatCell(dob))}</td></tr>
          <tr><td>${escapeHtml(formatCell(genderLabel))}</td><td>${escapeHtml(formatCell(gender))}</td></tr>
        </table>
        ${renderCompatibilityGrid(cells)}
        <div class="compat-number-grid">
          ${renderCompatibilityNumberCard(personalityLabel, personalityValue, personalityNote)}
          ${renderCompatibilityNumberCard(destinyLabel, destinyValue, destinyNote)}
          ${renderCompatibilityNumberCard(runningLabel, runningValue, runningNote)}
          ${renderCompatibilityNumberCard(zodiacLabel, zodiacValue, zodiacNote)}
        </div>
      </section>`;
  }
  if (type === "relationship") {
    const [, title, h1, h2, h3, h4, ...cells] = row;
    const bodyRows = chunk(cells, 4);
    return `
      <section class="compat-block">
        <table class="compat-relation">
          <tr><td class="compat-relation-title" colspan="4">${escapeHtml(formatCell(title))}</td></tr>
          <tr><th>${escapeHtml(formatCell(h1))}</th><th>${escapeHtml(formatCell(h2))}</th><th>${escapeHtml(formatCell(h3))}</th><th>${escapeHtml(formatCell(h4))}</th></tr>
          ${bodyRows.map((cellsRow) => `<tr>${cellsRow.map((cell) => `<td>${escapeHtml(formatCell(cell))}</td>`).join("")}</tr>`).join("")}
        </table>
      </section>`;
  }
  if (type === "synergic") {
    const [, title, arrowTitle, h1, h2, ...cells] = row;
    const gridCells = cells.slice(0, 9);
    const arrowCells = cells.slice(9);
    return `
      <section class="compat-block">
        <div class="compat-heading">${escapeHtml(formatCell(title))}</div>
        ${renderCompatibilityGrid(gridCells, true)}
        <div class="compat-red-title">${escapeHtml(formatCell(arrowTitle))}</div>
        <table>
          <tr><th>${escapeHtml(formatCell(h1))}</th><th>${escapeHtml(formatCell(h2))}</th></tr>
          ${chunk(arrowCells, 2).map((cellsRow) => `<tr>${cellsRow.map((cell) => `<td>${escapeHtml(formatCell(cell))}</td>`).join("")}</tr>`).join("")}
        </table>
      </section>`;
  }
  if (type === "analysis") {
    const [, title, ...cells] = row;
    return `
      <section class="compat-block">
        <div class="compat-heading">${escapeHtml(formatCell(title))}</div>
        <table>
          ${chunk(cells, 2).map((cellsRow) => `<tr>${cellsRow.map((cell) => `<td>${escapeHtml(formatCell(cell))}</td>`).join("")}</tr>`).join("")}
        </table>
      </section>`;
  }
  return "";
}

function renderCompatibilityGrid(cells: NumerologyExportRow, red = false) {
  return `
    <div class="compat-grid">
      ${Array.from({ length: 9 }, (_, index) => `<div class="compat-grid-cell${red && formatCell(cells[index]) !== "-" ? " red" : ""}">${escapeHtml(formatCell(cells[index]))}</div>`).join("")}
    </div>`;
}

function renderCompatibilityNumberCard(label: unknown, value: unknown, note: unknown) {
  return `
    <div class="compat-number-card">
      <div class="compat-number-label">${escapeHtml(formatCell(label as string | number | undefined | null))}</div>
      <div class="compat-number-value">${escapeHtml(formatCell(value as string | number | undefined | null))}</div>
      <div class="compat-number-note">${escapeHtml(formatCell(note as string | number | undefined | null))}</div>
    </div>`;
}

function chunk(values: NumerologyExportRow, size: number) {
  const chunks: NumerologyExportRow[] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

function formatCell(value: string | number | undefined | null) {
  return value === undefined || value === null || value === "" ? "-" : String(value);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  button: {
    alignSelf: "flex-end",
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: dark ? night.border : "#34a853",
    backgroundColor: dark ? night.surface : "#f8fff6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    shadowColor: "#0d5a1d",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3
  },
  fixedWrap: {
    position: "absolute",
    right: spacing.md,
    bottom: 86,
    zIndex: 50,
    elevation: 10
  },
  fixedButton: {
    minHeight: 46,
    shadowColor: "#145c24",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 8
  },
  buttonDisabled: { opacity: 0.68 },
  buttonText: { color: dark ? night.green : "#145c24", fontSize: 14, lineHeight: 18, fontWeight: "900" }
}));
