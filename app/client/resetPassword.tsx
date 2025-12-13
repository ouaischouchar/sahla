import React, { useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import supabase from "../../config/supabaseClient";

type Step = "email" | "otp" | "password";
type OtpTone = "neutral" | "error" | "success";

export default function ResetPassword() {
  const router = useRouter();
  const OTP_LENGTH = 8;

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [otpTone, setOtpTone] = useState<OtpTone>("neutral");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const otpRefs = useRef<Array<TextInput | null>>([]);

  const goBack = () => {
    if (step === "email") {
      router.back();
    } else if (step === "otp") {
      setStep("email");
      setOtpTone("neutral");
    } else {
      setStep("otp");
    }
  };

  const sendResetEmail = async () => {
    const cleanEmail = email.trim();
    setErrorText("");

    if (!cleanEmail) {
      setErrorText("Please enter your email.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    setLoading(false);

    if (error) {
      setErrorText(error.message || "Unable to send reset email. Try again.");
      return;
    }

    setStep("otp");
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^[0-9]?$/.test(value)) return;

    const updated = [...otpDigits];
    updated[index] = value;
    setOtpDigits(updated);
    setOtpTone("neutral");

    if (value && index < otpRefs.current.length - 1) {
      otpRefs.current[index + 1]?.focus();
    }
    if (!value && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const verifyCode = async () => {
    const code = otpDigits.join("");
    setErrorText("");

    if (code.length < OTP_LENGTH) {
      setErrorText("Enter the full code from the email.");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code,
      type: "recovery",
    });
    setLoading(false);

    if (error) {
      setOtpTone("error");
      setErrorText("Invalid or expired code. Try again.");
      return;
    }

    if (data?.session) {
      await supabase.auth.setSession(data.session);
    }

    setOtpTone("success");
    setStep("password");
  };

  const updatePassword = async () => {
    setErrorText("");
    if (!password || !confirmPassword) {
      setErrorText("Fill in both password fields.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorText("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setErrorText("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setErrorText(error.message || "Unable to reset password. Try again.");
      return;
    }

    Alert.alert("Success", "Password updated. Please log in.", [
      { text: "OK", onPress: () => router.replace("/client/clientLog") },
    ]);
  };

  const resendEmail = async () => {
    if (!email.trim()) return;
    await sendResetEmail();
  };

  const renderEmailStep = () => (
    <View>
      <Text style={styles.title}>Forgot password</Text>
      <Text style={styles.subtitle}>Please enter your email to reset the password</Text>
      <Text style={styles.inputLabel}>Enter your email</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter your email"
        placeholderTextColor="#5D5D5D"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <TouchableOpacity style={styles.actionButton} onPress={sendResetEmail} disabled={loading}>
        <Text style={styles.actionButtonText}>{loading ? "Sending..." : "Reset Password"}</Text>
      </TouchableOpacity>
    </View>
  );

  const renderOtpStep = () => (
    <View>
      <Text style={styles.title}>Check your email</Text>
      <Text style={styles.subtitle}>
        We sent a reset link to {email || "your email"}. Enter the {OTP_LENGTH} digit code that was
        mentioned in the email.
      </Text>
      <View style={styles.otpRow}>
        {otpDigits.map((digit, idx) => (
          <TextInput
            key={idx}
            ref={(ref) => (otpRefs.current[idx] = ref)}
            style={[
              styles.otpInput,
              otpTone === "error" ? styles.otpInputError : null,
              otpTone === "success" ? styles.otpInputSuccess : null,
            ]}
            maxLength={1}
            keyboardType="number-pad"
            value={digit}
            onChangeText={(val) => handleOtpChange(idx, val)}
            textAlign="center"
            placeholder="-"
            placeholderTextColor="#5D5D5D"
          />
        ))}
      </View>
      <TouchableOpacity style={styles.actionButton} onPress={verifyCode} disabled={loading}>
        <Text style={styles.actionButtonText}>{loading ? "Verifying..." : "Verify Code"}</Text>
      </TouchableOpacity>
      <Text style={styles.resendText}>
        Haven't got the email yet?{" "}
        <Text style={styles.resendLink} onPress={resendEmail}>
          Resend email
        </Text>
      </Text>
    </View>
  );

  const renderPasswordStep = () => (
    <View>
      <Text style={styles.title}>Set a new password</Text>
      <Text style={styles.subtitle}>
        Create a new password. Ensure it differs from previous ones for security.
      </Text>
      <Text style={styles.inputLabel}>Password</Text>
      <View style={styles.passwordRow}>
        <TextInput
          style={styles.passwordInput}
          placeholder="Password"
          placeholderTextColor="#5D5D5D"
          secureTextEntry={!showNewPassword}
          value={password}
          onChangeText={setPassword}
        />
        <TouchableOpacity onPress={() => setShowNewPassword((prev) => !prev)}>
          <Ionicons
            name={showNewPassword ? "eye-off" : "eye"}
            size={20}
            color="#5D5D5D"
            style={{ marginRight: 10 }}
          />
        </TouchableOpacity>
      </View>
      <Text style={styles.inputLabel}>Confirm Password</Text>
      <View style={styles.passwordRow}>
        <TextInput
          style={styles.passwordInput}
          placeholder="Confirm Password"
          placeholderTextColor="#5D5D5D"
          secureTextEntry={!showConfirmPassword}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />
        <TouchableOpacity onPress={() => setShowConfirmPassword((prev) => !prev)}>
          <Ionicons
            name={showConfirmPassword ? "eye-off" : "eye"}
            size={20}
            color="#5D5D5D"
            style={{ marginRight: 10 }}
          />
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={styles.actionButton} onPress={updatePassword} disabled={loading}>
        <Text style={styles.actionButtonText}>{loading ? "Updating..." : "Update Password"}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#0B3B33" />
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        {step === "email" && renderEmailStep()}
        {step === "otp" && renderOtpStep()}
        {step === "password" && renderPasswordStep()}
        {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#0B3B33",
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  header: {
    marginBottom: 12,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: "#0B3B33",
    flex: 1,
  },
  title: {
    color: "#FFB703",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
  },
  subtitle: {
    color: "#F5F5F5",
    opacity: 0.8,
    fontSize: 13,
    marginBottom: 22,
    lineHeight: 18,
  },
  inputLabel: {
    color: "#F5F5F5",
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#D9D9D9",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#0B3B33",
    marginBottom: 22,
  },
  actionButton: {
    backgroundColor: "#F6C11A",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 6,
  },
  actionButtonText: {
    color: "#0B3B33",
    fontWeight: "bold",
    fontSize: 15,
  },
  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  otpInput: {
    width: 40,
    height: 46,
    backgroundColor: "#D9D9D9",
    borderRadius: 8,
    fontSize: 18,
    color: "#0B3B33",
  },
  otpInputError: {
    backgroundColor: "#EB3B37",
    color: "#fff",
  },
  otpInputSuccess: {
    backgroundColor: "#21A35D",
    color: "#fff",
  },
  resendText: {
    color: "#F5F5F5",
    textAlign: "center",
    marginTop: 14,
    fontSize: 13,
  },
  resendLink: {
    color: "#F6C11A",
    fontWeight: "bold",
  },
  errorText: {
    color: "#EB3B37",
    marginTop: 12,
    fontSize: 13,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D9D9D9",
    borderRadius: 10,
    paddingRight: 6,
    marginBottom: 14,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#0B3B33",
  },
});
