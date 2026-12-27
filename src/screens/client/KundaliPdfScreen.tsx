import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { Dispatch, SetStateAction, useEffect, useMemo, useState } from "react";
import { Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Text, TextInput, useTheme } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

import { KundaliBanner, KundaliHeader } from "@/components/KundaliHeader";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  GeoLocationPlace,
  generateVerifiedKundaliReport,
  getGeolocationPlaces,
  KundaliBasicPayload
} from "@/services/kundali.service";
import { useAuthStore } from "@/store/auth.store";
import { useKundaliStore } from "@/store/kundali.store";

const genders = ["male", "female"] as const;
const indiaTimeZone = "GMT +05:30";
const indiaTimeZoneOffset = "5.5";
const minimumBirthDate = new Date(1900, 0, 1);

type FormState = {
  fullName: string;
  day: string;
  month: string;
  year: string;
  hour: string;
  min: string;
  sec: string;
  gender: string;
  place: string;
};

const initialForm: FormState = {
  fullName: "",
  day: "",
  month: "",
  year: "",
  hour: "",
  min: "",
  sec: "00",
  gender: "male",
  place: ""
};

export function KundaliPdfScreen() {
  const styles = useStyles();
  const { dark } = useTheme();
  const { language, t } = useTranslation();
  const setResult = useKundaliStore((state) => state.setResult);
  const signedIn = useAuthStore(state => state.isLoggedIn);
  const [form, setForm] = useState<FormState>(initialForm);
  const [selectedPlace, setSelectedPlace] = useState<GeoLocationPlace | null>(null);
  const [places, setPlaces] = useState<GeoLocationPlace[]>([]);
  const [placeLoading, setPlaceLoading] = useState(false);
  const [placeError, setPlaceError] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [pickerValue, setPickerValue] = useState(new Date(1990, 0, 1));
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const errors = useMemo(() => validate(form, selectedPlace), [form, selectedPlace]);
  const canSubmit = Object.keys(errors).length === 0 && !submitting;

  const [refreshVersion, setRefreshVersion] = useState(0);
  const pageRefresh = usePageRefresh({ onRefresh: () => setRefreshVersion(value => value + 1) });

  useEffect(() => {
    const query = form.place.trim();
    if (selectedPlace?.placeName === query) return;

    if (query.length < 3) return;

    const timeout = setTimeout(async () => {
      try {
        setPlaceLoading(true);
        const response = await getGeolocationPlaces(query);
        setPlaces(response);
      } catch (error) {
        setPlaceError(getApiErrorMessage(error, "Unable to load place suggestions"));
      } finally {
        setPlaceLoading(false);
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [form.place, selectedPlace?.placeName, refreshVersion]);

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const updatePlace = (value: string) => {
    setSelectedPlace(null);
    setPlaces([]);
    setPlaceError("");
    update("place", value);
  };

  const selectPlace = (place: GeoLocationPlace) => {
    setSelectedPlace(place);
    setForm((current) => ({ ...current, place: place.placeName }));
    setPlaces([]);
  };

  const submit = async () => {
    setSubmitted(true);
    setSubmitError("");

    if (!canSubmit || !selectedPlace) return;

    const payload: KundaliBasicPayload = {
      fullName: form.fullName.trim(),
      day: normalizeNumberField(form.day),
      month: normalizeNumberField(form.month),
      year: form.year.trim(),
      hour: normalizeNumberField(form.hour),
      min: normalizeNumberField(form.min),
      sec: normalizeNumberField(form.sec || "00"),
      gender: form.gender,
      place: selectedPlace.placeName,
      latitude: selectedPlace.latitude,
      longitude: selectedPlace.longitude,
      timeZone: getPayloadTimeZone(),
      language
    };

    try {
      setSubmitting(true);
      const response = await generateVerifiedKundaliReport(payload);
      setResult(response.report, response.request);
      router.push("/kundali-pdf-result");
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, "Unable to fetch Kundali details"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <KundaliHeader />

      <KeyboardAwareScrollView {...pageRefresh}
        style={styles.formScroller}
        contentContainerStyle={styles.content}
        enableOnAndroid
        extraScrollHeight={30}
        extraHeight={140}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <KundaliBanner
          title={t("Free Janam Kundali")}
          subtitle={t("Enter your birth details to create your chart.")}
        />

        <View style={styles.kundliGrid}>
          <View style={styles.formCard}>
            <Text style={styles.cardTitle}>{t("Birth details")}</Text>

            <View style={styles.twoColumnRow}>
              <View style={styles.column}>
                <LabeledInput
                  label="Name"
                  required
                  value={form.fullName}
                  onChangeText={(value) => update("fullName", value)}
                  error={submitted && Boolean(errors.fullName)}
                />
                <FieldError visible={submitted} message={errors.fullName} />
              </View>

              <View style={styles.column}>
                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>{t("Gender")} <Text style={styles.required}>*</Text></Text>
                  <View style={styles.genderRow}>
                    {genders.map((gender) => (
                      <Pressable
                        key={gender}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: form.gender === gender }}
                        style={[styles.genderButton, form.gender === gender && styles.genderButtonActive]}
                        onPress={() => update("gender", gender)}
                      >
                        <MaterialCommunityIcons name={gender === "male" ? "gender-male" : "gender-female"} size={18} color={dark ? night.ink : palette.ink} />
                        <Text style={[styles.genderText, form.gender === gender && styles.genderTextActive]}>{t(titleCase(gender))}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.twoColumnRow}>
              <View style={styles.column}>
                <PickerField
                  icon="calendar-month-outline"
                  label="Birth Date"
                  required
                  value={formatDisplayDate(form)}
                  placeholder="Select birth date"
                  error={submitted && Boolean(errors.day || errors.month || errors.year)}
                  onPress={() => { Keyboard.dismiss(); setPickerValue(parseFormDate(form) || new Date(1990, 0, 1)); setShowTimePicker(false); setShowDatePicker(true); }}
                />
                <FieldError visible={submitted} message={errors.day || errors.month || errors.year} />
              </View>

              <View style={styles.column}>
                <PickerField
                  icon="clock-outline"
                  label="Birth Time"
                  value={formatDisplayTime(form)}
                  placeholder="Select time"
                  error={submitted && Boolean(errors.hour || errors.min || errors.sec)}
                  onPress={() => { Keyboard.dismiss(); setPickerValue(parseFormTime(form)); setShowDatePicker(false); setShowTimePicker(true); }}
                />
                <FieldError visible={submitted} message={errors.hour || errors.min || errors.sec} />
              </View>
            </View>

            <LabeledInput
              label="Birth Place"
              required
              value={form.place}
              onChangeText={updatePlace}
              error={submitted && Boolean(errors.place)}
              right={placeLoading ? <TextInput.Icon icon="loading" /> : undefined}
            />
            <FieldError visible={submitted} message={errors.place} />
            {placeError ? <Text style={styles.errorText}>{t(placeError)}</Text> : null}
            {places.length ? (
              <View style={styles.suggestions}>
                {places.map((place) => (
                  <Pressable key={`${place.placeName}-${place.latitude}-${place.longitude}`} style={styles.suggestionItem} onPress={() => selectPlace(place)}>
                    <Text style={styles.suggestionTitle}>{place.placeName}</Text>
                    <Text style={styles.muted}>{place.timezoneId || place.countryName || indiaTimeZone}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {showDatePicker && Platform.OS !== "ios" ? (
              <DateTimePicker
                value={parseFormDate(form) || new Date(1990, 0, 1)}
                mode="date"
                minimumDate={minimumBirthDate}
                maximumDate={new Date()}
                onValueChange={(_, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) setDateParts(selectedDate, setForm);
                }}
                onDismiss={() => setShowDatePicker(false)}
                onNeutralButtonPress={() => setShowDatePicker(false)}
              />
            ) : null}

            {showTimePicker && Platform.OS !== "ios" ? (
              <DateTimePicker
                value={parseFormTime(form)}
                mode="time"
                is24Hour={false}
                onValueChange={(_, selectedDate) => {
                  setShowTimePicker(false);
                  if (selectedDate) setTimeParts(selectedDate, setForm);
                }}
                onDismiss={() => setShowTimePicker(false)}
                onNeutralButtonPress={() => setShowTimePicker(false)}
              />
            ) : null}

            {submitError ? <Text style={styles.errorText}>{t(submitError)}</Text> : null}
            <Button mode="contained" icon="arrow-right" buttonColor={palette.green} textColor="#FFFFFF" loading={submitting} disabled={!canSubmit && submitted} onPress={submit} style={styles.submitButton} contentStyle={styles.submitContent}>
              {t("Generate Kundali")}
            </Button>
          </View>

          {!signedIn && (
            <View style={styles.savedCard}>
              <MaterialCommunityIcons name="bookmark-multiple-outline" size={24} color={dark ? night.gold : colors.amber} />
              <View style={styles.savedCopy}>
                <Text style={styles.savedTitle}>{t("Saved Kundali")}</Text>
                <Text style={styles.muted}>{t("Please log in to see your saved horoscopes")}</Text>
              </View>
              <Button compact textColor={dark ? night.green : palette.green} onPress={() => router.push("/(auth)/login")}>{t("Login")}</Button>
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
      {Platform.OS === "ios" ? (
        <Modal
          visible={showDatePicker || showTimePicker}
          transparent
          animationType="slide"
          onRequestClose={() => { setShowDatePicker(false); setShowTimePicker(false); }}
        >
          <View style={styles.pickerOverlay}>
            <Pressable accessibilityLabel={t("Cancel")} style={StyleSheet.absoluteFill} onPress={() => { setShowDatePicker(false); setShowTimePicker(false); }} />
            <SafeAreaView edges={["bottom", "left", "right"]} style={[styles.pickerSheet, { height: showDatePicker ? 470 : 350 }]}>
              <View style={styles.pickerToolbar}>
                <Button onPress={() => { setShowDatePicker(false); setShowTimePicker(false); }}>{t("Cancel")}</Button>
                <Text style={styles.pickerTitle}>{t(showDatePicker ? "Birth Date" : "Birth Time")}</Text>
                <Button onPress={() => {
                  if (showDatePicker) setDateParts(pickerValue, setForm);
                  else setTimeParts(pickerValue, setForm);
                  setShowDatePicker(false);
                  setShowTimePicker(false);
                }}>{t("Done")}</Button>
              </View>
              <ScrollView bounces={false} contentContainerStyle={styles.pickerBody}>
                {showDatePicker || showTimePicker ? <DateTimePicker
                  key={showDatePicker ? "birth-date" : "birth-time"}
                  value={pickerValue}
                  mode={showDatePicker ? "date" : "time"}
                  display={showDatePicker ? "inline" : "spinner"}
                  minimumDate={showDatePicker ? minimumBirthDate : undefined}
                  maximumDate={showDatePicker ? new Date() : undefined}
                  themeVariant="light"
                  textColor={dark ? night.ink : colors.ink}
                  accentColor={colors.amber}
                  style={styles.iosPicker}
                  onValueChange={(_, selectedDate) => setPickerValue(selectedDate)}
                /> : null}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}

function LabeledInput({
  error,
  label,
  onChangeText,
  required = false,
  right,
  value
}: {
  error?: boolean;
  label: string;
  onChangeText: (value: string) => void;
  required?: boolean;
  right?: React.ReactNode;
  value: string;
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{t(label)} {required ? <Text style={styles.required}>*</Text> : null}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        mode="outlined"
        error={error}
        left={<TextInput.Icon icon={label === "Name" ? "account-outline" : "map-marker-outline"} color={dark ? night.gold : colors.amber} />}
        textColor={dark ? night.ink : palette.ink}
        outlineColor={dark ? night.ink : colors.border}
        activeOutlineColor={dark ? night.green : palette.green}
        right={right}
        outlineStyle={styles.inputOutline}
        style={styles.input}
      />
    </View>
  );
}

function PickerField({
  error,
  icon,
  label,
  onPress,
  placeholder,
  required = false,
  value
}: {
  error?: boolean;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  onPress: () => void;
  placeholder: string;
  required?: boolean;
  value: string;
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{t(label)} {required ? <Text style={styles.required}>*</Text> : null}</Text>
      <Pressable style={[styles.pickerField, error && styles.pickerFieldError]} onPress={onPress}>
        <MaterialCommunityIcons name={icon} size={18} color={dark ? night.muted : colors.cocoa} style={styles.pickerIcon} />
        <Text style={[styles.pickerText, !value && styles.placeholderText]} numberOfLines={1}>
          {value || t(placeholder)}
        </Text>
      </Pressable>
    </View>
  );
}

function FieldError({ visible, message }: { visible: boolean; message?: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  if (!visible || !message) return null;
  return <Text style={styles.fieldError}>{t(message)}</Text>;
}

function parseFormDate(form: FormState) {
  if (!inRange(form.day, 1, 31) || !inRange(form.month, 1, 12) || !inRange(form.year, 1900, new Date().getFullYear())) return null;
  return new Date(Number(form.year), Number(form.month) - 1, Number(form.day));
}

function parseFormTime(form: FormState) {
  const date = new Date();
  date.setHours(Number(form.hour || 0), Number(form.min || 0), Number(form.sec || 0), 0);
  return date;
}

function setDateParts(date: Date, setForm: Dispatch<SetStateAction<FormState>>) {
  setForm((current) => ({
    ...current,
    day: pad2(date.getDate()),
    month: pad2(date.getMonth() + 1),
    year: String(date.getFullYear())
  }));
}

function setTimeParts(date: Date, setForm: Dispatch<SetStateAction<FormState>>) {
  setForm((current) => ({
    ...current,
    hour: pad2(date.getHours()),
    min: pad2(date.getMinutes()),
    sec: pad2(date.getSeconds())
  }));
}

function formatDisplayDate(form: FormState) {
  const date = parseFormDate(form);
  if (!date) return "";
  return `${date.getDate()} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function formatDisplayTime(form: FormState) {
  if (!inRange(form.hour, 0, 23) || !inRange(form.min, 0, 59)) return "";
  const hour = Number(form.hour);
  const minute = Number(form.min);
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${pad2(minute)} ${period}`;
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function normalizeNumberField(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? pad2(parsed) : value.trim();
}

function getPayloadTimeZone() {
  return indiaTimeZoneOffset;
}

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function validate(form: FormState, selectedPlace: GeoLocationPlace | null) {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (!form.fullName.trim()) errors.fullName = "Name is required";
  if (!inRange(form.day, 1, 31)) errors.day = "Enter a valid day";
  if (!inRange(form.month, 1, 12)) errors.month = "Enter a valid month";
  if (!inRange(form.year, 1900, new Date().getFullYear())) errors.year = "Enter a valid year";
  if (!inRange(form.hour, 0, 23)) errors.hour = "Enter a valid hour";
  if (!inRange(form.min, 0, 59)) errors.min = "Enter a valid minute";
  if (form.sec && !inRange(form.sec, 0, 59)) errors.sec = "Enter a valid second";
  if (!form.place.trim() || !selectedPlace) errors.place = "Select a birth place from suggestions";
  return errors;
}

function inRange(value: string, min: number, max: number) {
  if (!value.trim()) return false;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max;
}

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[1] },
  pickerOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" },
  pickerSheet: { backgroundColor: dark ? night.surface : "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "85%", paddingBottom: spacing.sm },
  pickerToolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.sm, borderBottomWidth: 1, borderBottomColor: dark ? night.border : colors.border },
  pickerTitle: { fontSize: 16, fontWeight: "800", color: dark ? night.ink : colors.ink },
  pickerBody: { padding: spacing.sm },
  iosPicker: { width: "100%" },
  formScroller: { flex: 1 },
  content: { alignSelf: "center", width: "100%", maxWidth: 680, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 48, gap: spacing.lg },
  kundliGrid: { gap: spacing.lg },
  formCard: { borderRadius: 24, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, backgroundColor: dark ? night.raised : palette.card, padding: spacing.lg, gap: spacing.md },
  savedCard: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 20, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.raised : palette.card, padding: spacing.md },
  savedCopy: { flex: 1, gap: 3 },
  savedTitle: { color: dark ? night.ink : palette.ink, fontSize: 15, fontWeight: "700" },
  cardTitle: { color: dark ? night.gold : "#621D16", fontSize: 18, lineHeight: 24, fontWeight: "700", marginBottom: spacing.xs },
  twoColumnRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  column: { flexGrow: 1, flexBasis: 210, minWidth: 0, gap: spacing.xs },
  fieldBlock: { gap: spacing.xs },
  fieldLabel: { color: dark ? night.ink : palette.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  required: { color: dark ? night.danger : colors.danger },
  input: { backgroundColor: dark ? night.surface : colors.surface },
  inputOutline: { borderRadius: 14 },
  pickerField: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : colors.surface, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md },
  pickerIcon: { width: 20, textAlign: "center" },
  pickerFieldError: { borderColor: dark ? night.border : colors.danger },
  pickerText: { flex: 1, color: dark ? night.ink : colors.ink, fontSize: 14, lineHeight: 18, fontWeight: "700" },
  placeholderText: { color: dark ? night.muted : colors.cocoa, fontSize: 12, fontWeight: "600" },
  genderRow: { flexDirection: "row", gap: spacing.sm },
  genderButton: { flex: 1, minHeight: 48, flexDirection: "row", gap: 4, borderRadius: 14, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : colors.surface, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.sm },
  genderButtonActive: { borderColor: dark ? night.border : "#E87900", backgroundColor: dark ? night.raised : "#FFE4A3" },
  genderText: { color: dark ? night.ink : palette.ink, fontWeight: "500" },
  genderTextActive: { color: dark ? night.gold : "#713508", fontWeight: "700" },
  suggestions: { borderRadius: 14, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : colors.surface, overflow: "hidden" },
  suggestionItem: { padding: spacing.md, borderBottomWidth: 1, borderBottomColor: dark ? night.border : colors.border, gap: 2 },
  suggestionTitle: { color: dark ? night.ink : colors.ink, fontWeight: "800" },
  muted: { color: dark ? night.muted : palette.muted, fontSize: 13, lineHeight: 18 },
  fieldError: { color: dark ? night.danger : colors.danger, fontSize: 12, fontWeight: "700" },
  errorText: { color: dark ? night.danger : colors.danger, fontWeight: "700" },
  submitButton: { borderRadius: 15, marginTop: spacing.sm },
  submitContent: { minHeight: 48, flexDirection: "row-reverse" }
}));
