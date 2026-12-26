import { Redirect } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { lovable, NativeSignInError } from "@/integrations/lovable";
import { readable } from "@/lib/layout";
import { signIn, useSession } from "@/lib/supabase-auth";
import { useAppColorScheme } from "@/lib/theme";

const googleLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const dark = useAppColorScheme() === "dark";
  const { session, loading } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!loading && session) return <Redirect href="/" />;

  const withEmail = async () => {
    if (!email.trim() || !password) {
      setProblem("Enter your email and password.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await signIn(email.trim(), password);
    } catch {
      setProblem("That email and password didn't match. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const withGoogle = async () => {
    setProblem(null);
    const result = await lovable.auth.signInWithOAuth("google");
    if (!result.error) return;
    if (result.error instanceof NativeSignInError && result.error.code === "cancelled") return;
    setProblem("Google sign-in didn't work. Try again.");
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 20,
          paddingTop: insets.top + 32,
          paddingBottom: insets.bottom + 32,
        }}
      >
        <Text className="text-[48px] font-bold leading-[56px] tracking-tighter text-foreground">Ritual</Text>
        <Text className="mt-stack text-[17px] leading-[22px] text-muted-foreground">
          Sign in with your Ritual account to pick up your habits, lectures and deadlines.
        </Text>

        <View className="mt-group gap-item">
          <Input
            accessibilityLabel="Email"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
          />
          <Input
            accessibilityLabel="Password"
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            autoComplete="current-password"
            onSubmitEditing={withEmail}
          />
          {problem ? <Text className="text-[15px] leading-[20px] text-destructive">{problem}</Text> : null}
          <Button onPress={withEmail} disabled={busy} className="min-h-[50px]">
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </View>

        <View className="mt-group">
          <Pressable
            accessibilityRole="button"
            onPress={withGoogle}
            className="min-h-[50px] flex-row items-center justify-center rounded-control active:opacity-80"
            style={{
              gap: 12,
              paddingHorizontal: 16,
              backgroundColor: dark ? "#131314" : "#FFFFFF",
              borderWidth: 1,
              borderColor: dark ? "#8E918F" : "#747775",
            }}
          >
            <View accessible={false}>
              <SvgXml xml={googleLogo} width={18} height={18} />
            </View>
            <Text className="text-[14px] font-medium leading-[20px]" style={{ color: dark ? "#E3E3E3" : "#1F1F1F" }}>
              Continue with Google
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
