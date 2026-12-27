import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useEffect, useState } from "react";
import { BackHandler, Keyboard, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Button, Text, useTheme } from "react-native-paper";

import { AstrologerBottomNav } from "@/components/AstrologerNavigation";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Calculation } from "@/components/Numerology/Lushu-grid/constants";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

export { NumerologyResultScreen, PersonalityDestinyScreen } from "@/components/Numerology/Lushu-grid";
export { PythagorasGridScreen } from "@/components/Numerology/Pythoras";
export { VedicGridScreen } from "@/components/Numerology/Vedic-grid";
export { NameFrequencyScreen } from "@/components/Numerology/NameFrequency";

type Gender = "Male" | "Female" | "Other";

const calculationOptions: { label: string; value: Calculation }[] = [
  { label: "Lo Shu Grid", value: "lo-shu-grid" },
  { label: "Vedic Grid", value: "vedic-grid" },
  { label: "Pythagoras Grid", value: "pythagoras-grid" },
  { label: "Name Frequency", value: "name-frequency" },
  { label: "Compatibility/Relationship", value: "compatibility-relationship" },
  { label: "Mobile Numerology", value: "mobile-numerology" },
  { label: "Daily Numeroscope", value: "daily-numeroscope" }
];
const minimumDobDate = new Date(1900, 0, 1);

export function NumerologyScreen() {
  const styles = useStyles();
  const { dark } = useTheme();
  const pageRefresh = usePageRefresh();
  const { t } = useTranslation();
  const formParams = useLocalSearchParams<{
    fullName?: string;
    dob?: string;
    gender?: Gender;
    calculation?: Calculation;
    mobileNumber?: string;
    personBFullName?: string;
    personBDob?: string;
    personBGender?: Gender;
  }>();
  const [fullName, setFullName] = useState(String(formParams.fullName || ""));
  const [dob, setDob] = useState(String(formParams.dob || ""));
  const [gender, setGender] = useState<Gender>(formParams.gender || "Male");
  const [personBFullName, setPersonBFullName] = useState(String(formParams.personBFullName || ""));
  const [personBDob, setPersonBDob] = useState(String(formParams.personBDob || ""));
  const [personBGender, setPersonBGender] = useState<Gender>(formParams.personBGender || "Female");
  const [mobileNumber, setMobileNumber] = useState(String(formParams.mobileNumber || ""));
  const [calculation, setCalculation] = useState<Calculation>(formParams.calculation || "lo-shu-grid");
  const [calculationOpen, setCalculationOpen] = useState(false);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [showPersonBDobPicker, setShowPersonBDobPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date(1990, 0, 1));
  const [focused, setFocused] = useState<"name" | "mobile" | "partner" | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      router.replace("/astrologer");
      return true;
    });

    return () => subscription.remove();
  }, []);

  const paramsKey = JSON.stringify([
    formParams.calculation,
    formParams.dob,
    formParams.fullName,
    formParams.gender,
    formParams.mobileNumber,
    formParams.personBDob,
    formParams.personBFullName,
    formParams.personBGender
  ]);
  const [previousParams, setPreviousParams] = useState(paramsKey);
  if (previousParams !== paramsKey) {
    setPreviousParams(paramsKey);
    if (formParams.fullName !== undefined) setFullName(String(formParams.fullName));
    if (formParams.dob !== undefined) setDob(String(formParams.dob));
    if (formParams.gender) setGender(formParams.gender);
    if (formParams.calculation) setCalculation(formParams.calculation);
    if (formParams.mobileNumber !== undefined) setMobileNumber(String(formParams.mobileNumber));
    if (formParams.personBFullName !== undefined) setPersonBFullName(String(formParams.personBFullName));
    if (formParams.personBDob !== undefined) setPersonBDob(String(formParams.personBDob));
    if (formParams.personBGender) setPersonBGender(formParams.personBGender);
  }

  const isCompatibility = calculation === "compatibility-relationship";
  const isMobileNumerology = calculation === "mobile-numerology";
  const hasPersonAData = fullName.trim().length > 1 && isValidDob(dob.trim()) && gender;
  const hasPersonBData = personBFullName.trim().length > 1 && isValidDob(personBDob.trim()) && personBGender;
  const hasMobileData = /^\d{10}$/.test(mobileNumber.trim());
  const canSubmit =
    fullName.trim().length > 1 &&
    isValidDob(dob.trim()) &&
    gender &&
    (isCompatibility
      ? hasPersonBData
      : isMobileNumerology
        ? hasMobileData
        : calculation === "lo-shu-grid" || calculation === "vedic-grid" || calculation === "pythagoras-grid" || calculation === "name-frequency");

  const submit = () => {
    setSubmitted(true);
    setCalculationOpen(false);
    if (!canSubmit) return;
    const pathname =
      calculation === "vedic-grid"
        ? "/astrologer/vedic-grid"
        : calculation === "pythagoras-grid"
          ? "/astrologer/pythagoras-grid"
          : calculation === "name-frequency"
            ? "/astrologer/name-frequency"
            : calculation === "compatibility-relationship"
              ? "/astrologer/compatibility-relationship"
              : calculation === "mobile-numerology"
                ? "/astrologer/mobile-numerology"
                : "/astrologer/numerology-result";

    router.push({
      pathname,
      params: {
        fullName: fullName.trim(),
        dob: dob.trim(),
        gender,
        calculation,
        mobileNumber: mobileNumber.trim(),
        personBFullName: personBFullName.trim(),
        personBDob: personBDob.trim(),
        personBGender
      }
    });
  };

  const clearForm = () => {
    setFullName("");
    setDob("");
    setPersonBFullName("");
    setPersonBDob("");
    setPersonBGender("Female");
    setMobileNumber("");
    setSubmitted(false);
    setCalculationOpen(false);
    setShowDobPicker(false);
    setShowPersonBDobPicker(false);
  };

  const hasFormData = Boolean(fullName.trim() || dob.trim() || mobileNumber.trim() || personBFullName.trim() || personBDob.trim());
  const calculationField = (
    <View style={[styles.formStack, calculationOpen && styles.focused]}>
      <FieldIcon icon="arrow-down-circle" />
      <View style={styles.calculationSelect}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: calculationOpen }} style={styles.calculationTrigger} onPress={() => setCalculationOpen((open) => !open)}>
          <Text style={styles.calculationValue}>{t(calculationOptions.find((item) => item.value === calculation)?.label || "")}</Text>
          <MaterialCommunityIcons name={calculationOpen ? "chevron-up" : "chevron-down"} size={22} color={dark ? night.ink : "#111"} />
        </Pressable>
        {calculationOpen ? (
          <View style={styles.calculationMenu}>
            {calculationOptions.map((item) => (
              <Pressable
                key={item.value}
                style={[styles.calculationOption, calculation === item.value && styles.calculationOptionActive]}
                onPress={() => {
                  setCalculation(item.value);
                  setCalculationOpen(false);
                }}
              >
                <Text style={[styles.calculationOptionText, calculation === item.value && styles.calculationOptionTextActive]}>
                  {t(item.label)}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Button mode="text" icon="arrow-left" compact onPress={() => router.replace("/astrologer")}>{t("Back")}</Button>
        <Text variant="headlineSmall" style={styles.headerTitle}>{t("Numerology")}</Text>
        <LanguageSelector />
      </View>

      <KeyboardAwareScrollView {...pageRefresh}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid={false}
        extraScrollHeight={30}
        extraHeight={140}
      >
        <View style={styles.panel}>
          <View style={[styles.formStack, focused === "name" && styles.focused]}>
            <FieldIcon icon="account" />
            <TextInput
              onFocus={() => setFocused("name")}
              onBlur={() => setFocused(null)}
              selectionColor={dark ? night.gold : undefined}
              cursorColor={dark ? night.gold : undefined}
              value={fullName}
              onChangeText={setFullName}
              placeholder={t("Full Name")}
              placeholderTextColor={dark ? night.muted : "#9c9c9c"}
              style={styles.input}
            />
          </View>
          <View style={styles.formStack}>
            <FieldIcon icon="calendar-month" />
            <Pressable style={styles.dateSelect} onPress={() => { Keyboard.dismiss(); setPickerDate(parseDob(dob) || new Date(1990, 0, 1)); setShowDobPicker(true); }}>
              <Text style={[styles.dateSelectText, !dob && styles.placeholderText]}>{dob || t("Date of Birth (DD-MM-YYYY)")}</Text>
            </Pressable>
          </View>
          {showDobPicker && Platform.OS !== "ios" ? (
            <DateTimePicker
              value={parseDob(dob) || new Date(1990, 0, 1)}
              mode="date"
              minimumDate={minimumDobDate}
              maximumDate={new Date()}
              onValueChange={(_, selectedDate) => {
                setShowDobPicker(false);
                setDob(formatDob(selectedDate));
              }}
              onDismiss={() => setShowDobPicker(false)}
              onNeutralButtonPress={() => setShowDobPicker(false)}
            />
          ) : null}
          <View style={styles.genderRow}>
            {(["Male", "Female", "Other"] as Gender[]).map((item) => (
              <Pressable key={item} onPress={() => setGender(item)} style={[styles.genderBtn, gender === item && styles.genderBtnActive]}>
                <Text style={[styles.genderText, gender === item && styles.genderTextActive]}>{t(item)}</Text>
              </Pressable>
            ))}
          </View>
          {!isCompatibility ? calculationField : null}
          {isMobileNumerology ? (
            <View style={[styles.formStack, focused === "mobile" && styles.focused]}>
              <FieldIcon icon="cellphone" />
              <TextInput
                onFocus={() => setFocused("mobile")}
                onBlur={() => setFocused(null)}
                selectionColor={dark ? night.gold : undefined}
                cursorColor={dark ? night.gold : undefined}
                value={mobileNumber}
                onChangeText={(value) => setMobileNumber(value.replace(/\D/g, "").slice(0, 10))}
                placeholder={t("Mobile Number")}
                placeholderTextColor={dark ? night.muted : "#9c9c9c"}
                keyboardType="phone-pad"
                maxLength={10}
                style={styles.input}
              />
            </View>
          ) : null}
          {isCompatibility ? (
            <View style={styles.personBPanel}>
              <Text style={styles.personBTitle}>{t("Person B")}</Text>
              <View style={[styles.formStack, focused === "partner" && styles.focused]}>
                <FieldIcon icon="account-heart" />
                <TextInput
                  onFocus={() => setFocused("partner")}
                  onBlur={() => setFocused(null)}
                  selectionColor={dark ? night.gold : undefined}
                  cursorColor={dark ? night.gold : undefined}
                  value={personBFullName}
                  onChangeText={setPersonBFullName}
                  placeholder={t("Full Name")}
                  placeholderTextColor={dark ? night.muted : "#9c9c9c"}
                  style={styles.input}
                />
              </View>
              <View style={styles.genderRow}>
                {(["Male", "Female", "Other"] as Gender[]).map((item) => (
                  <Pressable key={item} onPress={() => setPersonBGender(item)} style={[styles.genderBtn, personBGender === item && styles.genderBtnActive]}>
                    <Text style={[styles.genderText, personBGender === item && styles.genderTextActive]}>{t(item)}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.formStack}>
                <FieldIcon icon="calendar-heart" />
                <Pressable style={styles.dateSelect} onPress={() => { Keyboard.dismiss(); setPickerDate(parseDob(personBDob) || new Date(1990, 0, 1)); setShowPersonBDobPicker(true); }}>
                  <Text style={[styles.dateSelectText, !personBDob && styles.placeholderText]}>{personBDob || t("Date of Birth (DD-MM-YYYY)")}</Text>
                </Pressable>
              </View>
              {showPersonBDobPicker && Platform.OS !== "ios" ? (
                <DateTimePicker
                  value={parseDob(personBDob) || new Date(1990, 0, 1)}
                  mode="date"
                  minimumDate={minimumDobDate}
                  maximumDate={new Date()}
                  onValueChange={(_, selectedDate) => {
                    setShowPersonBDobPicker(false);
                    setPersonBDob(formatDob(selectedDate));
                  }}
                  onDismiss={() => setShowPersonBDobPicker(false)}
                  onNeutralButtonPress={() => setShowPersonBDobPicker(false)}
                />
              ) : null}
            </View>
          ) : null}
          {isCompatibility ? calculationField : null}
          {submitted && !canSubmit ? (
            <Text style={styles.validation}>
              {isCompatibility && hasPersonAData
                ? t("Enter Person B full name, DOB, and gender.")
                : isMobileNumerology && !hasMobileData
                  ? t("Enter a valid 10 digit mobile number.")
                  : calculation !== "lo-shu-grid" && calculation !== "vedic-grid" && calculation !== "pythagoras-grid" && calculation !== "name-frequency" && !isCompatibility
                    ? t("Please select Lo Shu Grid, Vedic Grid, Pythagoras Grid, Name Frequency, Compatibility/Relationship, or Mobile Numerology calculation.")
                  : t("Enter full name, DOB, and gender.")}
            </Text>
          ) : null}
          <View style={styles.actionRow}>
            {hasFormData ? (
              <Pressable style={styles.clearBtn} onPress={clearForm}>
                <MaterialCommunityIcons name="close-circle-outline" size={18} color={dark ? night.ink : "#111"} />
                <Text style={styles.clearText}>{t("Clear")}</Text>
              </Pressable>
            ) : null}
            <Pressable style={[styles.submitBtn, styles.submitBtnFlex]} onPress={submit}>
              <Text style={styles.submitText}>{t("Submit")}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAwareScrollView>

      {Platform.OS === "ios" && (showDobPicker || showPersonBDobPicker) ? (
        <Modal
          visible={showDobPicker || showPersonBDobPicker}
          transparent
          animationType="slide"
          onRequestClose={() => { setShowDobPicker(false); setShowPersonBDobPicker(false); }}
        >
          <View style={styles.pickerOverlay}>
            <Pressable
              accessibilityLabel={t("Cancel")}
              style={StyleSheet.absoluteFill}
              onPress={() => { setShowDobPicker(false); setShowPersonBDobPicker(false); }}
            />
            <SafeAreaView edges={["bottom", "left", "right"]} style={styles.pickerSheet}>
              <View style={styles.pickerToolbar}>
                <Button onPress={() => { setShowDobPicker(false); setShowPersonBDobPicker(false); }}>{t("Cancel")}</Button>
                <Text>{t("Date of Birth")}</Text>
                <Button onPress={() => {
                  if (showPersonBDobPicker) setPersonBDob(formatDob(pickerDate));
                  else setDob(formatDob(pickerDate));
                  setShowDobPicker(false);
                  setShowPersonBDobPicker(false);
                }}>{t("Done")}</Button>
              </View>
              <DateTimePicker
                value={pickerDate}
                mode="date"
                display="inline"
                minimumDate={minimumDobDate}
                maximumDate={new Date()}
                themeVariant={dark ? "dark" : "light"}
                textColor={dark ? night.ink : colors.ink}
                style={styles.iosPicker}
                onValueChange={(_, selectedDate) => setPickerDate(selectedDate)}
              />
            </SafeAreaView>
          </View>
        </Modal>
      ) : null}
      <AstrologerBottomNav active="home" respectSafeArea />
    </SafeAreaView>
  );
}

function formatDob(date: Date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function parseDob(value: string) {
  const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function isValidDob(value: string) {
  const date = parseDob(value);
  if (!date || formatDob(date) !== value || date < minimumDobDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date <= today;
}

function FieldIcon({ icon }: { icon: keyof typeof MaterialCommunityIcons.glyphMap }) {
  const styles = useStyles();
  const { dark } = useTheme();
  return (
    <View pointerEvents="none" style={styles.fieldIcon}>
      <MaterialCommunityIcons name={icon} size={24} color={dark ? night.green : "#111"} />
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  pickerOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" },
  pickerSheet: { backgroundColor: dark ? night.surface : "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.sm, minHeight: 450 },
  pickerToolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  iosPicker: { height: 370, width: "100%" },
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : "#f8f7f2" },
  header: {
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: dark ? night.border : colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg
  },
  headerTitle: { color: dark ? night.ink : colors.ink, fontWeight: "700", fontSize: 15 },
  scroll: { flex: 1 },
  content: { minHeight: "100%", alignSelf: "center", width: "100%", maxWidth: 420, backgroundColor: dark ? night.background[0] : "#ffffc9", padding: spacing.lg, paddingBottom: 104 },
  panel: { borderWidth: dark ? 1 : 0, borderColor: dark ? night.border : undefined, marginTop: spacing.lg, borderRadius: 12, backgroundColor: dark ? night.surface : "#fffdf0", padding: spacing.lg, gap: spacing.lg, shadowColor: "#0d3440", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.16, shadowRadius: 8, elevation: 5 },
  focused: { borderColor: dark ? night.gold : undefined },
  formStack: { borderWidth: dark ? 1 : 0, borderColor: dark ? "#817A68" : undefined, minHeight: 50, flexDirection: "row", alignItems: "center", borderRadius: 10, backgroundColor: dark ? night.raised : "#fff", paddingHorizontal: 7, shadowColor: "#0d3440", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 4, elevation: 3 },
  fieldIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: dark ? night.positive : "#e8f8e8", alignItems: "center", justifyContent: "center", marginRight: spacing.sm },
  input: { flex: 1, minHeight: 46, ...(Platform.OS === "ios" ? { height: 46 } : {}), paddingVertical: 8, paddingHorizontal: 0, color: dark ? night.ink : "#111", fontFamily: "serif", fontSize: 16, textAlignVertical: "center" },
  dateSelect: { flex: 1, minHeight: 46, justifyContent: "center", paddingRight: spacing.sm },
  dateSelectText: { color: dark ? night.ink : "#111", fontFamily: "serif", fontSize: 16, lineHeight: 22 },
  placeholderText: { color: dark ? night.muted : "#9c9c9c" },
  genderRow: { borderWidth: dark ? 1 : 0, borderColor: dark ? "#817A68" : undefined, flexDirection: "row", gap: spacing.sm, padding: 4, borderRadius: 11, backgroundColor: dark ? night.raised : "#fff", shadowColor: "#0d3440", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  genderBtn: { flex: 1, minHeight: 42, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "transparent" : "#f8f8f8", paddingHorizontal: 4, paddingVertical: 3 },
  genderBtnActive: { backgroundColor: dark ? night.green : "#c7efc8", shadowColor: "#1d8d31", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 3, elevation: 2 },
  genderText: { color: dark ? night.ink : "#111", fontSize: 13, lineHeight: 16, textAlign: "center", fontWeight: "700" },
  genderTextActive: { color: dark ? night.positive : "#145c24", fontWeight: "900" },
  calculationSelect: { flex: 1 },
  calculationTrigger: { minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: spacing.sm },
  calculationValue: { flexShrink: 1, fontFamily: "serif", fontSize: 16, color: dark ? night.ink : "#111", fontWeight: "700" },
  calculationMenu: { marginTop: 4, marginRight: spacing.sm, marginBottom: 7, borderRadius: 8, backgroundColor: dark ? night.surface : "#f8fff6", overflow: "hidden" },
  calculationOption: { minHeight: 38, justifyContent: "center", paddingHorizontal: spacing.sm, borderTopWidth: 1, borderTopColor: dark ? night.border : "#e1f1df" },
  calculationOptionActive: { backgroundColor: dark ? night.positive : "#c7efc8" },
  calculationOptionText: { fontFamily: "serif", fontSize: 15, color: dark ? night.ink : "#111" },
  calculationOptionTextActive: { color: dark ? night.green : "#145c24", fontWeight: "900" },
  personBPanel: { gap: spacing.md, borderRadius: 10, borderWidth: 1, borderColor: dark ? night.border : "#bde8c2", backgroundColor: dark ? night.surface : "#f8fff6", padding: spacing.md },
  personBTitle: { color: dark ? night.green : "#145c24", fontSize: 16, lineHeight: 20, fontWeight: "900" },
  validation: { color: dark ? night.danger : colors.danger, fontSize: 12, fontWeight: "800", lineHeight: 17, paddingHorizontal: 2 },
  actionRow: { flexDirection: "row", gap: spacing.sm },
  clearBtn: { borderWidth: dark ? 1 : 0, borderColor: dark ? "#817A68" : undefined, minWidth: 104, minHeight: 44, borderRadius: 10, backgroundColor: dark ? night.raised : "#fff", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: spacing.sm, paddingVertical: 3, shadowColor: "#0d3440", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 4, elevation: 2 },
  clearText: { fontFamily: "serif", fontWeight: "900", color: dark ? night.ink : "#111", fontSize: 15, lineHeight: 18, textAlign: "center" },
  submitBtn: { minHeight: 44, borderRadius: 10, backgroundColor: dark ? night.gold : "#ffcf28", alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.sm, paddingVertical: 3, shadowColor: "#8a6500", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 5, elevation: 4 },
  submitBtnFlex: { flex: 1 },
  submitText: { fontFamily: "serif", fontWeight: "900", color: "#111", fontSize: 17, lineHeight: 20, textAlign: "center" }
}));
