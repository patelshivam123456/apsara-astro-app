import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useVoiceCallStore } from "@/store/voiceCall.store";
import { useRef, useState } from "react";
import { Alert, Modal, Platform, ScrollView, StyleSheet, View, type GestureResponderEvent } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { Button, IconButton, Text, useTheme } from "react-native-paper";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useVoiceIdentity, voiceHistoryKey } from "@/hooks/useVoiceAppointments";
import { getApiErrorMessage } from "@/services/apiClient";
import { bookVoiceAppointment, startDirectVoiceCall, type VoiceAppointment, type VoiceBookingSlot } from "@/services/voice.service";

export function VoiceBookingButton({ astrologerId, name, image, appointment, card, showDirectCall, largeCallButton, style, contentStyle, labelStyle, buttonColor, textColor }: {
  astrologerId?: string;
  name: string;
  image?: string;
  appointment?: VoiceAppointment;
  card?: boolean;
  showDirectCall?: boolean;
  largeCallButton?: boolean;
  style?: React.ComponentProps<typeof Button>["style"];
  contentStyle?: React.ComponentProps<typeof Button>["contentStyle"];
  buttonColor?: string;
  textColor?: string;
  labelStyle?: React.ComponentProps<typeof Button>["labelStyle"];
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const { signedIn, personId, isAstrologer } = useVoiceIdentity();
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const mutationKey = ["book-voice", personId, astrologerId];
  const booking = useMutation({
    mutationKey,
    mutationFn: ({ astrologer, client, slot }: { astrologer: string; client: string; slot: VoiceBookingSlot }) =>
      bookVoiceAppointment(astrologer, client, slot),
    onSuccess: rememberAppointment
  });
  const directCallKey = ["direct-voice-call", personId];
  const directCall = useMutation({
    mutationKey: directCallKey,
    mutationFn: ({ astrologer, client }: { astrologer: string; client: string }) =>
      startDirectVoiceCall(astrologer, client),
    onSuccess: rememberAppointment
  });

  async function rememberAppointment(booked: VoiceAppointment) {
    const key = voiceHistoryKey(booked.clientPublicUuid);
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<VoiceAppointment[]>(key, (current) => [
      booked,
      ...(current || []).filter((item) => item.publicId !== booked.publicId)
    ]);
  }

  const latest = appointment ?? booking.data;
  const booked = latest?.clientPublicUuid === personId && latest.astrologerPublicUuid === astrologerId ? latest : undefined;
  const status = booked?.status.toUpperCase();
  const pendingStatus = status === "PENDING" || status === "REQUESTED";
  const justBooked = !!booked && booked.publicId === booking.data?.publicId;
  const callReady = !!booked?.roomName && !booked.endTime &&
    (["ACCEPTED", "RINGING", "IN_PROGRESS"].includes(status || "") || (justBooked && pendingStatus));
  const bookingPending = !callReady && !booked?.endTime && pendingStatus;

  function canStart() {
    if (!signedIn) {
      router.push({ pathname: "/(auth)/login", params: { mode: "client" } });
      return false;
    }
    if (!personId) {
      Alert.alert(t("Voice Call"), t("Your public profile ID is unavailable. Sign in again and try once more."));
      return false;
    }
    return true;
  }

  function handlePress(event: GestureResponderEvent) {
    event.stopPropagation();
    if (busy.current || !astrologerId || bookingPending || queryClient.isMutating({ mutationKey, exact: true }) || !canStart()) return;
    if (callReady && booked.roomName) {
      router.navigate({ pathname: "/voice-call", params: { room: booked.roomName, name, image, invite: booked.publicId } });
      return;
    }
    setShowBookingForm(true);
  }

  async function submitSlot(slot: VoiceBookingSlot) {
    if (busy.current || !astrologerId || queryClient.isMutating({ mutationKey, exact: true }) || !canStart()) return;

    busy.current = true;
    try {
      await booking.mutateAsync({ astrologer: astrologerId, client: personId, slot });
      setShowBookingForm(false);
    } finally {
      busy.current = false;
    }
  }

  async function handleDirectCall(event: GestureResponderEvent) {
    event.stopPropagation();
    if (busy.current || !astrologerId || queryClient.isMutating({ mutationKey: directCallKey, exact: true }) || !canStart()) return;

    const active = useVoiceCallStore.getState().session;
    if (active) return router.navigate({ pathname: "/voice-call", params: active.params });

    busy.current = true;
    try {
      const call = await directCall.mutateAsync({ astrologer: astrologerId, client: personId });
      if (call.roomName) {
        router.navigate({ pathname: "/voice-call", params: { room: call.roomName, name, image, invite: call.publicId, direct: "1" } });
      }
    } catch (error) {
      Alert.alert(t("Unable to start the voice call."), t(getApiErrorMessage(error)));
    } finally {
      busy.current = false;
    }
  }

  if (isAstrologer && signedIn) return null;
  const bookingButton = (
    <Button
      mode={card ? (callReady || buttonColor ? "contained" : "outlined") : "contained-tonal"}
      icon={callReady ? "phone" : "calendar-plus"}
      compact
      style={[card && styles.cardButton, card && showDirectCall && styles.bookingInRow, style]}
      contentStyle={[card && styles.cardButtonContent, contentStyle]}
      labelStyle={[card && styles.cardButtonLabel, labelStyle]}
      buttonColor={buttonColor ?? (card ? (callReady ? "#22643a" : "#fff7e4") : undefined)}
      textColor={textColor ?? (card ? (callReady ? "#fff" : colors.cocoa) : undefined)}
      loading={booking.isPending}
      disabled={booking.isPending || directCall.isPending || bookingPending || !astrologerId}
      onPress={handlePress}
    >
      {t(callReady ? "Call Now" : bookingPending ? "Booking Pending" : "Book Slot")}
    </Button>
  );

  return (
    <>
      {showDirectCall ? (
        <View style={styles.actionRow}>
          {bookingButton}
          <IconButton
            icon="phone"
            size={largeCallButton ? 20 : 13}
            style={largeCallButton ? styles.largeCallButton : styles.callButton}
            iconColor={dark ? night.gold : colors.amber}
            accessibilityLabel={t("Start direct call")}
            loading={directCall.isPending}
            disabled={booking.isPending || directCall.isPending || !astrologerId}
            onPress={handleDirectCall}
          />
        </View>
      ) : bookingButton}
      {showBookingForm && <BookingSlotDialog onClose={() => setShowBookingForm(false)} onSubmit={submitSlot} submitting={booking.isPending} />}
    </>
  );
}

const pickerFields = [
  ["date", "Appointment date", "calendar"],
  ["start", "Start time", "clock-outline"],
  ["end", "End time", "clock-outline"]
] as const;

type PickerField = typeof pickerFields[number][0];
const timeLabel = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

function dateOnly(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function onDate(day: Date, time: Date) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes());
}

function currentMinute(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
}

function BookingSlotDialog({ onClose, onSubmit, submitting }: {
  onClose: () => void;
  onSubmit: (slot: VoiceBookingSlot) => Promise<void>;
  submitting: boolean;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [date, setDate] = useState(() => dateOnly(new Date()));
  const [start, setStart] = useState<Date>();
  const [end, setEnd] = useState<Date>();
  const [picker, setPicker] = useState<{ field: PickerField; value: Date; minimum: Date }>();
  const [error, setError] = useState("");

  function openPicker(field: PickerField) {
    const now = new Date();
    const today = dateOnly(now);
    const earliest = date.getTime() === today.getTime() ? currentMinute(now) : date;
    const minimum = field === "date" ? today
      : field === "end" && start ? new Date(Math.max(earliest.getTime(), start.getTime() + 60_000))
      : earliest;
    if (field !== "date" && dateOnly(minimum).getTime() !== date.getTime()) {
      setError(t("Choose a later appointment date or an earlier start time."));
      return;
    }
    const selected = { date, start, end }[field];
    setError("");
    setPicker({ field, minimum, value: selected && selected >= minimum ? selected : minimum });
  }

  function select(field: PickerField, value: Date) {
    setPicker(undefined);
    if (field === "date") {
      setDate(dateOnly(value));
      setStart(undefined);
      setEnd(undefined);
      setError("");
      return;
    }

    const time = onDate(date, value);
    if (time < currentMinute(new Date())) {
      setError(t("Choose the current time or a future time."));
      return;
    }
    if (field === "end" && start && time <= start) {
      setError(t("End time must be later than start time."));
      return;
    }
    setError("");
    if (field === "start") {
      setStart(time);
      if (end && end <= time) setEnd(undefined);
    } else {
      setEnd(time);
    }
  }

  async function submit() {
    if (submitting) return;
    if (!start || !end) {
      setError(t("Select a start time and an end time."));
      return;
    }
    if (start < currentMinute(new Date())) {
      setError(t("Choose the current time or a future time."));
      return;
    }
    if (end <= start) {
      setError(t("End time must be later than start time."));
      return;
    }

    const appointmentDate = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part) => String(part).padStart(2, "0")).join("-");
    setError("");
    try {
      await onSubmit({
        appointmentDate,
        startHour: start.getHours(),
        startMinute: start.getMinutes(),
        endHour: end.getHours(),
        endMinute: end.getMinutes()
      });
    } catch (cause) {
      setError(getApiErrorMessage(cause, t("Unable to book a slot")));
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.dialogHeader}>
            <Text variant="titleLarge" style={styles.dialogTitle}>{t("Book Slot")}</Text>
            <IconButton icon="close" accessibilityLabel={t("Close")} onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.form}>
            {pickerFields.map(([field, label, icon]) => {
              const time = field === "start" ? start : end;
              const value = field === "date" ? date.toLocaleDateString() : time && timeLabel.format(time);
              return (
                <Button key={field} mode="outlined" icon={icon} disabled={submitting || !!picker} onPress={() => openPicker(field)}>
                  {t(label)}{value ? ` · ${value}` : ""}
                </Button>
              );
            })}
            {picker && (
              <DateTimePicker
                key={picker.field}
                value={picker.value}
                mode={picker.field === "date" ? "date" : "time"}
                display={Platform.OS === "ios" ? (picker.field === "date" ? "inline" : "spinner") : "default"}
                minimumDate={picker.minimum}
                locale={Platform.OS === "ios" ? "en-US" : undefined}
                is24Hour={false}
                onValueChange={(_, value) => {
                  if (Platform.OS === "ios") setPicker({ ...picker, value });
                  else select(picker.field, value);
                }}
                onDismiss={() => setPicker(undefined)}
              />
            )}
            {picker && Platform.OS === "ios" && (
              <Button onPress={() => select(picker.field, picker.value)}>{t("Done")}</Button>
            )}
            {!!error && <Text style={styles.formError} accessibilityLiveRegion="polite">{error}</Text>}
            <Button mode="contained" loading={submitting} disabled={submitting || !!picker} onPress={submit}>
              {t("Submit")}
            </Button>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg, backgroundColor: "rgba(0,0,0,0.45)" },
  dialog: { width: "100%", maxWidth: 420, maxHeight: "100%", borderRadius: 20, backgroundColor: dark ? night.surface : colors.surface },
  dialogHeader: { flexDirection: "row", alignItems: "center", paddingLeft: spacing.lg },
  dialogTitle: { flex: 1, color: dark ? night.ink : colors.ink },
  form: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
  formError: { color: dark ? night.danger : colors.danger },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  bookingInRow: { flex: 1 },
  largeCallButton: { width: 44, height: 44, margin: 0, borderRadius: 14, backgroundColor: dark ? night.raised : "#FCEFC7" },
  callButton: { margin: 0, width: 24, height: 28 },
  cardButton: { alignSelf: "stretch", borderRadius: 8, borderColor: dark ? night.border : "#e0c88b" },
  cardButtonContent: { minHeight: 44 },
  cardButtonLabel: { fontSize: 12, lineHeight: 16, fontWeight: "700", marginHorizontal: 6 }
}));
