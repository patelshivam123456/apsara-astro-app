import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useState } from "react";
import { Image, ScrollView, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Controller, useForm } from "react-hook-form";
import { Button, Dialog, HelperText, Portal, Snackbar, Text, TextInput, useTheme } from "react-native-paper";
import { z } from "zod";

import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomePageHeader } from "@/components/HomePageHeader";
import { OtpVerificationDialog } from "@/components/OtpVerificationDialog";
import { homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { forgotPassword, generateOtp } from "@/services/auth.service";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/store/auth.store";

const schema = z.object({
  username: z.string().min(1, "Username is required").email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters")
});

type FormValues = z.infer<typeof schema>;

export function LoginScreen() {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const { next } = useLocalSearchParams<{ next?: string }>();
  function finishLogin() {
    if (next === "settings") return router.replace({ pathname: "/(drawer)/settings", params: { account: "1" } });
    if (next === "edit") {
      const astrologer = useAuthStore.getState().roles.includes("ROLE_ASTROLOGER");
      return router.replace({ pathname: astrologer ? "/astrologer/profile-me" : "/client-profile", params: { edit: "1" } });
    }
    router.replace(next === "profile" ? "/client-profile" : "/astrologer");
  }
  const signIn = useAuthStore((state) => state.signIn);
  const [secure, setSecure] = useState(true);
  const [error, setError] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [sendingReset, setSendingReset] = useState(false);
  const [message, setMessage] = useState("");
  const [registerChoiceOpen, setRegisterChoiceOpen] = useState(false);
  const [loginChannel, setLoginChannel] = useState<"email" | "mobileNo">("mobileNo");
  const [mobileNo, setMobileNo] = useState("");
  const [otp, setOtp] = useState("");
  const [otpOpen, setOtpOpen] = useState(false);
  const [mobileSubmitting, setMobileSubmitting] = useState(false);

  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "" }
  });

  const inputTheme = {
    colors: {
      background: dark ? night.surface : "#fff",
      primary: dark ? night.green : "#116C3C",
      onSurface: dark ? night.ink : palette.ink,
      onSurfaceVariant: dark ? night.muted : "#56584F",
      outline: dark ? night.border : "#CECEBE"
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setError("");
    try {
      await signIn(values.username, values.password, "email");
      finishLogin();
    } catch (err) {
      setError(getApiErrorMessage(err, "Login failed"));
    }
  });

  const submitMobile = async () => {
    if (!/^\d{10}$/.test(mobileNo)) { setError("Mobile number must be 10 digits."); return; }
    try {
      setMobileSubmitting(true);
      await generateOtp(mobileNo, "mobileNo");
      setOtpOpen(true);
      setError("");
    } catch (err) { setError(getApiErrorMessage(err, "Unable to send OTP")); }
    finally { setMobileSubmitting(false); }
  };

  const submitMobileOtp = async () => {
    if (!/^\d{6}$/.test(otp)) { setError("Enter the 6 digit OTP."); return; }
    try {
      setMobileSubmitting(true);
      await signIn(mobileNo, "", "mobileNo", otp);
      setOtpOpen(false);
      finishLogin();
    } catch (err) { setError(getApiErrorMessage(err, "Login failed")); }
    finally { setMobileSubmitting(false); }
  };

  const sendReset = async () => {
    if (!forgotEmail.trim()) {
      setError("Username is required");
      return;
    }
    try {
      setSendingReset(true);
      await forgotPassword(forgotEmail.trim());
      setForgotOpen(false);
      setForgotEmail("");
      setMessage("Reset password email sent successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to send reset email"));
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <HomePageHeader home title={forgotOpen ? t("Reset Password") : t("Login")} onBack={() => router.replace("/astrologer")} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <LinearGradient colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={styles.hero}>
          <Image accessible={false} source={require("@/assets/home-banner-zodiac.png")} style={styles.zodiac} />
          <Image accessible={false} source={require("@/assets/new_logo_apsara.jpeg")} style={styles.logo} />
          <View style={styles.heroCopy}>
            <Text style={styles.mainTitle}>{forgotOpen ? t("Forgot password") : t("Welcome back")}</Text>
            <Text style={styles.muted}>{forgotOpen
              ? t("Enter your registered email to receive reset password instructions.")
              : loginChannel === "mobileNo" ? t("Sign in with a one-time code sent to your mobile.") : t("Sign in with your email and password.")}</Text>
          </View>
        </LinearGradient>
        {forgotOpen ? (
          <View style={styles.card}>
            <TextInput
              label={t("Email")}
              value={forgotEmail}
              onChangeText={setForgotEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              mode="outlined"
              theme={inputTheme}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              contentStyle={styles.inputContent}
            />

            {error ? <HelperText type="error" visible>{t(error)}</HelperText> : null}

            <Button
              mode="contained"
              buttonColor="#08743C" textColor="#fff"
              loading={sendingReset}
              onPress={sendReset}
              style={styles.primaryBtn}
              labelStyle={styles.primaryBtnText}
            >
              {t("Send Reset Link")}
            </Button>

            <Button
              mode="outlined" textColor={dark ? night.green : "#155F36"}
              onPress={() => {
                setForgotOpen(false);
                setError("");
              }}
            >
              {t("Back to Login")}
            </Button>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.channelChoices}>
              {(["mobileNo", "email"] as const).map(channel => {
                const active = loginChannel === channel;
                return (
                  <Pressable key={channel} accessibilityRole="tab" accessibilityState={{ selected: active }}
                    onPress={() => { setLoginChannel(channel); setError(""); }}
                    style={[styles.channelChoice, active && styles.channelChoiceActive]}>
                    <MaterialCommunityIcons name={channel === "mobileNo" ? "cellphone" : "email-outline"} size={20} color={dark ? (active ? night.green : night.muted) : active ? "#155F36" : palette.muted} />
                    <Text style={[styles.channelChoiceText, active && styles.channelChoiceTextActive]}>{t(channel === "mobileNo" ? "Mobile" : "Email")}</Text>
                  </Pressable>
                );
              })}
            </View>

            {loginChannel === "email" ? <Controller
              control={control}
              name="username"
              render={({ field, fieldState }) => (
                <>
                  <TextInput
                    label={t("Email")}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={field.value}
                    onChangeText={field.onChange}
                    mode="outlined"
                    theme={inputTheme}
                    style={styles.input}
                    outlineStyle={styles.inputOutline}
                    contentStyle={styles.inputContent}
                  />
                  {fieldState.error?.message?<HelperText type="error" visible={!!fieldState.error}>
                    {t(fieldState.error?.message)}
                  </HelperText>:null}
                </>
              )}
            /> : <TextInput
              label={t("Mobile Number")}
              left={<TextInput.Affix text="+91" textStyle={{ color: dark ? night.ink : palette.ink }} />}
              value={mobileNo}
              onChangeText={(value) => setMobileNo(value.replace(/\D/g, "").slice(0, 10))}
              keyboardType="phone-pad"
              maxLength={10}
              mode="outlined"
              theme={inputTheme}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              contentStyle={styles.inputContent}
            />}

            {loginChannel === "email" ? <Controller
              control={control}
              name="password"
              render={({ field, fieldState }) => (
                <>
                  <TextInput
                    label={t("Password")}
                    value={field.value}
                    onChangeText={field.onChange}
                    secureTextEntry={secure}
                    mode="outlined"
                    theme={inputTheme}
                    style={styles.input}
                    outlineStyle={styles.inputOutline}
                    contentStyle={styles.inputContent}
                    right={
                      <TextInput.Icon
                        icon={secure ? "eye" : "eye-off"}
                        onPress={() => setSecure((value) => !value)}
                      />
                    }
                  />
                  {fieldState.error?.message?<HelperText type="error" visible={!!fieldState.error}>
                    {t(fieldState.error?.message)}
                  </HelperText>:null}
                </>
              )}
            /> : null}

            {error ? <HelperText type="error" visible>{t(error)}</HelperText> : null}

            <Button
              mode="contained"
              buttonColor="#08743C" textColor="#fff"
              loading={loginChannel === "email" ? formState.isSubmitting : mobileSubmitting}
              onPress={loginChannel === "email" ? () => onSubmit() : submitMobile}
              style={styles.primaryBtn}
              labelStyle={styles.primaryBtnText}
            >
              {loginChannel === "email" ? t("Login") : t("Send OTP")}
            </Button>

            <Button mode="text" textColor={dark ? night.green : "#155F36"} onPress={() => { setError(""); setForgotOpen(true); }}>
              {t("Forgot Password")}
            </Button>

            <TouchableOpacity style={styles.registerPrompt} onPress={() => setRegisterChoiceOpen(true)}>
              <Text style={styles.registerPromptText}>
                {t("Don't have an account?")}{" "}
                <Text style={styles.registerPromptLink}>{t("Register Now")}</Text>
              </Text>
            </TouchableOpacity>

          </View>

        )}
      </ScrollView>
      <Portal>
        <OtpVerificationDialog
          visible={otpOpen}
          recipient={`+91 ${mobileNo}`}
          value={otp}
          onChange={setOtp}
          loading={mobileSubmitting}
          onCancel={() => { setOtpOpen(false); setOtp(""); }}
          onSubmit={submitMobileOtp}
        />
        <Dialog visible={registerChoiceOpen} style={styles.dialog} onDismiss={() => setRegisterChoiceOpen(false)}>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView>
              <LinearGradient colors={dark ? night.background : palette.background} style={styles.choiceList}>
                <View style={styles.dialogHeader}>
                  <Text accessibilityRole="header" style={styles.dialogTitle}>{t("Choose Registration Type")}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("Close")} style={styles.close} onPress={() => setRegisterChoiceOpen(false)}>
                    <MaterialCommunityIcons name="close" size={22} color={dark ? night.ink : palette.ink} />
                  </Pressable>
                </View>
                {(["client", "astrologer"] as const).map(type => (
                  <Pressable key={type} accessibilityRole="button" style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                    onPress={() => {
                      setRegisterChoiceOpen(false);
                      router.push({ pathname: "/(auth)/register", params: { type } });
                    }}>
                    <View style={[styles.badge, type === "astrologer" && styles.gold]}>
                      <MaterialCommunityIcons name={type === "client" ? "account-outline" : "star-four-points-outline"} size={25}
                        color={dark ? night.gold : type === "client" ? "#155F36" : "#795100"} />
                    </View>
                    <Text style={styles.optionLabel}>{t(type === "client" ? "Register as a Client" : "Register as an Astrologer")}</Text>
                    <MaterialCommunityIcons name="chevron-right" size={21} color={dark ? night.muted : palette.muted} />
                  </Pressable>
                ))}
              </LinearGradient>
            </ScrollView>
          </Dialog.ScrollArea>
        </Dialog>
      </Portal>
      <Snackbar visible={!!message} onDismiss={() => setMessage("")} duration={3500}>
        {t(message)}
      </Snackbar>
    </SafeAreaView>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[0] },
  content: { width: "100%", maxWidth: 520, alignSelf: "center", padding: 16, paddingBottom: 32, gap: 18 },
  hero: { flexDirection: "row", gap: 14, padding: 18, borderRadius: 20, alignItems: "center", overflow: "hidden", minHeight: 142 },
  zodiac: { position: "absolute", width: 280, height: 187, right: -90, opacity: 0.2 },
  logo: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: dark ? night.border : "#FFF9DB" },
  heroCopy: { flex: 1, gap: 6 },
  mainTitle: { fontSize: 24, fontWeight: "500", color: dark ? night.ink : palette.ink },
  muted: { fontSize: 14, lineHeight: 21, color: dark ? night.gold : "#514617" },
  card: { padding: 18, gap: 14, borderRadius: 22, backgroundColor: dark ? night.surface : "#fff", borderWidth: 1, borderColor: dark ? night.border : "#EDE7CB" },
  channelChoices: { flexDirection: "row", padding: 4, borderRadius: 16, backgroundColor: dark ? night.raised : palette.card },
  channelChoice: { flex: 1, flexDirection: "row", minHeight: 46, alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 12, padding: 6 },
  channelChoiceActive: { backgroundColor: dark ? night.positive : "#E2F5E7" },
  channelChoiceText: { color: dark ? night.muted : palette.muted, fontSize: 15, flexShrink: 1 },
  channelChoiceTextActive: { color: dark ? night.green : "#155F36", fontWeight: "500" },
  input: { backgroundColor: dark ? night.surface : "#fff" },
  inputOutline: { borderRadius: 13 },
  inputContent: { fontSize: 16, fontWeight: "400" },
  primaryBtn: { borderRadius: 14, marginTop: 4 },
  primaryBtnText: { fontSize: 16, fontWeight: "500", lineHeight: 24, marginVertical: 13 },
  registerPrompt: { borderTopColor: dark ? night.border : "#ECE9DB", borderTopWidth: 1, paddingTop: 18, paddingBottom: 6 },
  registerPromptText: { color: dark ? night.muted : palette.muted, fontSize: 14, textAlign: "center", lineHeight: 22 },
  registerPromptLink: { color: dark ? night.green : "#12673B", fontWeight: "500", textDecorationLine: "underline" },
  dialog: { backgroundColor: dark ? night.background[0] : palette.background[0], borderRadius: 24, overflow: "hidden", maxHeight: "85%", maxWidth: 460, alignSelf: "center", width: "90%", marginHorizontal: 0 },
  scrollArea: { paddingHorizontal: 0, marginBottom: 0, borderWidth: 0, borderColor: "transparent" },
  choiceList: { padding: 18, gap: 12 },
  dialogHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  dialogTitle: { flex: 1, fontSize: 20, lineHeight: 27, fontWeight: "500", color: dark ? night.ink : palette.ink },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  option: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: dark ? night.surface : "#fff", borderRadius: 16, borderWidth: 1, borderColor: dark ? night.border : "#EDE7CB" },
  optionLabel: { flex: 1, fontWeight: "500", fontSize: 16, lineHeight: 22, color: dark ? night.ink : palette.ink },
  badge: { backgroundColor: dark ? night.positive : "#E2F5E7", borderRadius: 22, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  gold: { backgroundColor: dark ? night.surface : "#FFF1B3" },
  pressed: { backgroundColor: dark ? night.raised : palette.card }
}));
