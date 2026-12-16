import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, IconButton, Text } from "react-native-paper";
import { router, useLocalSearchParams } from "expo-router";

import { VoiceProfileAvatar } from "@/components/VoiceProfileAvatar";
import { useDirectChat } from "@/hooks/useDirectChat";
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
  const { t } = useTranslation();
  const { phase, messages, startedAt, error, send, cancel } = useDirectChat(appointmentId, room);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList>(null);
  const connected = phase === "connected";
  const ended = phase === "ended";

  async function submit() {
    if (!connected || sending || !draft.trim()) return;
    setSending(true);
    try {
      if (await send(draft.trim())) setDraft((current) => current === draft ? "" : current);
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView style={styles.window} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <VoiceProfileAvatar name={name} image={image} size={42} />
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.name}>{name}</Text>
            <Text accessibilityLiveRegion="polite" style={styles.status}>{t(labels[phase])}</Text>
          </View>
          <ChatTimer key={startedAt} start={startedAt} ended={ended} />
        </View>
        <FlatList
          ref={list}
          style={styles.flex}
          contentContainerStyle={styles.messages}
          data={messages}
          keyExtractor={(item) => (item.mine ? "me:" : "peer:") + item.id}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={<Text style={styles.empty}>{t(connected ? "Send a message to start the conversation." : labels[phase])}</Text>}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.mine && styles.mine]}>
              <Text selectable style={[styles.text, item.mine && styles.light]}>{item.text}</Text>
              <Text style={[styles.time, item.mine && styles.light]}>
                {new Date(item.sentAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
          )}
        />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{t(error)}</Text>}
        {connected && (
          <View style={styles.composer}>
            <TextInput
              style={styles.input} value={draft} onChangeText={setDraft} multiline
              placeholder={t("Type a message")} placeholderTextColor="#55706e"
              accessibilityLabel={t("Message")}
            />
            <IconButton icon="send" mode="contained" iconColor="white" containerColor="#11665f"
              accessibilityLabel={t("Send")} disabled={sending || !draft.trim()} onPress={submit} />
          </View>
        )}
        <Button textColor={ended ? "#103b46" : "#ac3131"} onPress={ended ? leave : cancel}>
          {t(ended ? "Close" : "Cancel chat")}
        </Button>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#fffaf0" },
  window: { flex: 1, width: "100%", maxWidth: 760, alignSelf: "center" },
  flex: { flex: 1 },
  header: { backgroundColor: "#103b46", padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { color: "#fff", fontSize: 17, fontWeight: "700" },
  status: { color: "#d8eeea", fontSize: 12 },
  timer: { color: "#ffda89", fontVariant: ["tabular-nums"], fontSize: 18, fontWeight: "700" },
  messages: { flexGrow: 1, padding: 16, gap: 10 },
  empty: { textAlign: "center", color: "#456663", marginVertical: 28 },
  bubble: { alignSelf: "flex-start", maxWidth: "84%", padding: 12, backgroundColor: "#e5efeb", borderRadius: 16, borderBottomLeftRadius: 3 },
  mine: { alignSelf: "flex-end", backgroundColor: "#11665f", borderBottomLeftRadius: 16, borderBottomRightRadius: 3 },
  text: { color: "#103b46", fontSize: 16, lineHeight: 22 },
  light: { color: "#fff" },
  time: { color: "#456663", alignSelf: "flex-end", fontSize: 10, marginTop: 4 },
  error: { textAlign: "center", color: "#ac3131", padding: 12 },
  composer: { flexDirection: "row", alignItems: "center", marginHorizontal: 12, borderRadius: 24, backgroundColor: "#fff", borderColor: "#b3ceca", borderWidth: 1 },
  input: { flex: 1, color: "#103b46", paddingHorizontal: 16, paddingVertical: 10, maxHeight: 120, fontSize: 16 }
});
