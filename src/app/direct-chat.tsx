import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, FlatList, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, IconButton, Text, useTheme } from "react-native-paper";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";

import { VoiceProfileAvatar } from "@/components/VoiceProfileAvatar";
import { type Message, useDirectChat } from "@/hooks/useDirectChat";
import { useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { useTranslation } from "@/context/LanguageContext";

const labels = {
  connecting: "Connecting…",
  waiting: "Waiting for the other person…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  ended: "Chat ended"
};

function ChatTimer({ start, ended }: { start?: number; ended: boolean }) {
  const styles = useStyles();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!start || ended) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [start, ended]);
  const seconds = start ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
  return <Text style={styles.timer}>{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</Text>;
}

export default function DirectChat() {
  const { room, appointmentId, name, image } = useLocalSearchParams<{
    room: string; appointmentId: string; name?: string; image?: string;
  }>();
  const { personId } = useVoiceIdentity();
  if (!room || !appointmentId || !personId) return <SafeAreaView><Button onPress={leave}>Back</Button></SafeAreaView>;
  return <ChatWindow key={personId + appointmentId} room={room} appointmentId={appointmentId} name={name || "Chat"} image={image} />;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/astrologer");
}

function ChatWindow({ room, appointmentId, name, image }: {
  room: string; appointmentId: string; name: string; image?: string;
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const pageRefresh = usePageRefresh({ queries: ["voice-appointments"] });
  const { t } = useTranslation();
  const { phase, messages, startedAt, error, send, cancel, changeMessage, deleteForMe, peerTyping, notifyTyping, stopTyping, markSeen } = useDirectChat(appointmentId, room);
  const [draft, setDraft] = useState("");
  const [selection, setSelection] = useState<{ id: string; mine: boolean; mode: "menu" | "edit" | "delete"; text: string }>();
  const editing = selection?.mode === "edit";
  const input = editing ? selection.text : draft;
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const connected = phase === "connected";
  const ended = phase === "ended";

  const focused = useIsFocused();
  const [active, setActive] = useState(false);
  const [visible, setVisible] = useState<string[]>([]);
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: { item: Message }[] }) => {
    setVisible(viewableItems.filter(({ item }) => !item.mine).map(({ item }) => item.id));
  }, []);

  useEffect(() => {
    const sync = () => setActive(AppState.currentState === "active" &&
      (Platform.OS !== "web" || document.hasFocus()));
    const subscription = AppState.addEventListener("change", sync);
    if (Platform.OS === "web") {
      window.addEventListener("focus", sync);
      window.addEventListener("blur", sync);
    }
    sync();
    return () => {
      subscription.remove();
      if (Platform.OS === "web") {
        window.removeEventListener("focus", sync);
        window.removeEventListener("blur", sync);
      }
    };
  }, []);

  useEffect(() => {
    if (!connected || !focused || !active) return stopTyping();
    visible.forEach(markSeen);
  }, [connected, focused, active, visible, markSeen, stopTyping]);

  const original = selection && messages.find((item) => item.mine === selection.mine && item.id === selection.id);
  const canSubmit = connected && !sending && !!input.trim() &&
    (!selection || (editing && input.trim() !== original?.text));

  async function submit() {
    if (!canSubmit) return;
    setSending(true);
    try {
      if (editing) {
        if (await changeMessage(selection.id, input)) setSelection(undefined);
      } else if (await send(draft.trim())) setDraft((current) => current === draft ? "" : current);
    } finally {
      setSending(false);
    }
  }

  async function confirmDelete() {
    if (!selection || sending) return;
    setSending(true);
    try {
      if (await changeMessage(selection.id, null)) setSelection(undefined);
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "web" ? undefined : "padding"}>
      <SafeAreaView style={styles.window} edges={{ top: "additive", left: "additive", right: "additive", bottom: keyboardVisible ? "off" : "additive" }}>
        <View style={styles.header}>
          <VoiceProfileAvatar name={name} image={image} size={42} />
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.name}>{name}</Text>
            <Text accessibilityLiveRegion="polite" style={styles.status}>{t(connected && peerTyping ? "Typing…" : labels[phase])}</Text>
          </View>
          <View style={styles.controls}>
            <ChatTimer key={startedAt} start={startedAt} ended={ended} />
            <Button compact textColor={ended ? "#fff" : "#ffbdb5"} onPress={ended ? leave : cancel}>
              {t(ended ? "Close" : "Cancel chat")}
            </Button>
          </View>
        </View>
        <FlatList {...pageRefresh}
          ref={list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onLayout={() => {
            if (keyboardVisible || Keyboard.isVisible()) list.current?.scrollToEnd({ animated: false });
          }}
          style={styles.flex}
          contentContainerStyle={styles.messages}
          data={messages}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          keyExtractor={(item) => (item.mine ? "me:" : "peer:") + item.id}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={<Text style={styles.empty}>{t(connected ? "Send a message to start the conversation." : labels[phase])}</Text>}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.mine && styles.mine, item.deleted && !item.mine && styles.deletedReceived]}>
              <Text selectable={!item.deleted} style={[styles.text, item.mine && styles.light, item.deleted && styles.deleted]}>
                {item.deleted ? t("This message was deleted") : item.text}
              </Text>
              <View style={styles.meta}>
                {item.edited && <Text style={[styles.time, (item.mine || item.deleted) && styles.light]}>{t("Edited")}</Text>}
                <Text style={[styles.time, (item.mine || item.deleted) && styles.light]}>
                  {new Date(item.sentAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </Text>
                {item.mine && !item.deleted && item.receipt && (
                  <MaterialCommunityIcons name="check-all" size={18}
                    accessibilityLabel={t(item.receipt === "seen" ? "Seen" : "Delivered")}
                    color={item.receipt === "seen" ? "#66ccff" : "#c3cdcd"} />
                )}
                {connected && !item.deleted && (
                  <IconButton icon="dots-horizontal" size={18} iconColor={item.mine ? "white" : "#456663"} style={styles.more}
                    accessibilityLabel={t("Message options")} disabled={sending || !!selection}
                    onPress={() => {
                      stopTyping();
                      setSelection({ id: item.id, mine: item.mine, text: item.text, mode: item.mine ? "menu" : "delete" });
                    }} />
                )}
              </View>
            </View>
          )}
        />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{t(error)}</Text>}
        {connected && original && (
          <Text style={styles.preview} numberOfLines={1}>{original.text}</Text>
        )}
        {connected && selection && (
          <View style={[styles.actions, selection.mode === "delete" && styles.deleteActions]}>
            {selection.mode === "menu" ? (
              <>
                <Button disabled={sending} onPress={() => setSelection({ ...selection, mode: "edit" })}>{t("Edit")}</Button>
                <Button textColor={dark ? night.danger : "#ac3131"} onPress={() => setSelection({ ...selection, mode: "delete" })}>{t("Delete")}</Button>
              </>
            ) : selection.mode === "edit" ? (
              <Text style={styles.flex}>{t("Editing message")}</Text>
            ) : (
              <>
                {selection.mine && (
                  <Button textColor={dark ? night.danger : "#ac3131"} loading={sending} disabled={sending} onPress={confirmDelete}>
                    {t("Delete for everyone")}
                  </Button>
                )}
                <Button disabled={sending} onPress={() => {
                  deleteForMe(selection.id, selection.mine);
                  setSelection(undefined);
                }}>{t("Delete for me")}</Button>
              </>
            )}
            <Button disabled={sending} onPress={() => setSelection(undefined)}>{t("Cancel")}</Button>
          </View>
        )}
        {connected && (!selection || editing) && (
          <View style={styles.composer}>
            <TextInput
              key={editing ? "edit" : "draft"} autoFocus={editing} editable={!editing || !sending}
              style={styles.input} value={input} multiline
              onChangeText={(text) => {
                if (editing) setSelection({ ...selection, text });
                else { setDraft(text); notifyTyping(text); }
              }}
              onFocus={() => { if (!editing) notifyTyping(draft); }}
              onBlur={stopTyping}
              returnKeyType="send"
              submitBehavior="submit"
              onSubmitEditing={submit}
              onKeyPress={Platform.OS === "web" ? (event) => {
                // React Native Web uses keydown for multiline inputs.
                const key = event.nativeEvent as Partial<KeyboardEvent>;
                if (key.key !== "Enter" || key.shiftKey || key.isComposing || key.keyCode === 229) return;
                event.preventDefault();
                if (!key.repeat) void submit();
              } : undefined}
              placeholder={t("Type a message")} placeholderTextColor={dark ? night.ink : "#55706e"}
              accessibilityLabel={t("Message")}
            />
            <IconButton icon={editing ? "check" : "send"} mode="contained" iconColor="white" containerColor="#11665f"
              accessibilityLabel={t(editing ? "Save" : "Send")} disabled={!canSubmit} onPress={submit} />
          </View>
        )}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const viewabilityConfig = { itemVisiblePercentThreshold: 50, minimumViewTime: 300 };

const useStyles = createAppStyles((dark) => StyleSheet.create({
  page: { flex: 1, backgroundColor: dark ? night.background[0] : "#fffaf0" },
  window: { flex: 1, width: "100%", maxWidth: 760, alignSelf: "center" },
  flex: { flex: 1 },
  controls: { alignItems: "center", maxWidth: "42%" },
  header: { backgroundColor: "#103b46", paddingHorizontal: 16, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { color: "#fff", fontSize: 17, fontWeight: "700" },
  status: { color: dark ? night.ink : "#d8eeea", fontSize: 12 },
  timer: { color: dark ? night.gold : "#ffda89", fontVariant: ["tabular-nums"], fontSize: 18, fontWeight: "700" },
  messages: { flexGrow: 1, padding: 16, gap: 10 },
  empty: { textAlign: "center", color: dark ? night.ink : "#456663", marginVertical: 28 },
  bubble: { alignSelf: "flex-start", maxWidth: "84%", padding: 12, backgroundColor: dark ? night.raised : "#e5efeb", borderRadius: 16, borderBottomLeftRadius: 3 },
  mine: { alignSelf: "flex-end", backgroundColor: "#11665f", borderBottomLeftRadius: 16, borderBottomRightRadius: 3 },
  text: { color: dark ? night.ink : "#103b46", fontSize: 16, lineHeight: 22 },
  light: { color: "#fff" },
  deletedReceived: { backgroundColor: "#47545a" },
  deleted: { fontStyle: "italic", color: dark ? night.ink : "#d1d5db" },
  deleteActions: { flexDirection: "column", paddingVertical: 8 },
  more: { margin: 0, width: 32, height: 30 },
  preview: { marginHorizontal: 16, padding: 8, borderLeftWidth: 3, borderColor: dark ? night.border : "#11665f", backgroundColor: dark ? night.raised : "#e5efeb", color: dark ? night.ink : "#103b46" },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", paddingHorizontal: 12 },
  meta: { flexDirection: "row", alignSelf: "flex-end", alignItems: "center", gap: 4, marginTop: 4 },
  time: { color: dark ? night.ink : "#456663", fontSize: 10 },
  error: { textAlign: "center", color: dark ? night.danger : "#ac3131", padding: 12 },
  composer: { flexDirection: "row", alignItems: "center", marginHorizontal: 12, marginVertical: 6, borderRadius: 24, backgroundColor: dark ? night.surface : "#fff", borderColor: dark ? night.border : "#b3ceca", borderWidth: 1 },
  input: { flex: 1, color: dark ? night.ink : "#103b46", paddingHorizontal: 16, paddingVertical: 10, maxHeight: 120, fontSize: 16 }
}));
