import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from "../../config/supabaseClient";

export default function TaskerLog() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const router = useRouter();

  const handleLogin = async () => {
    if (!email || !password) {
      alert("Email and password are required");
      return;
    }

    console.log("DEBUG-001: Trying to log in tasker");

    // 1️⃣ AUTH LOGIN
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

    if (authError) {
      console.log("DEBUG-002: Login failed:", authError.message);
      alert("Wrong email or password");
      return;
    }

    const userId = authData.user?.id;
    const userEmail = authData.user?.email;

    if (!userId || !userEmail) {
      alert("Login failed");
      return;
    }

    console.log("DEBUG-003: Auth user id:", userId);

    let taskerRow = null;

    // 2️⃣ FETCH BY ID
    console.log("DEBUG-004: Fetching tasker by ID");
    const { data: byId, error: byIdError } = await supabase
      .from("tasker")
      .select("id, name, email, phone")
      .eq("id", userId)
      .maybeSingle();

    console.log("DEBUG-005: Result from ID lookup:", byId, byIdError);

    if (byId?.name) {
      taskerRow = byId;
    } else {
      // 3️⃣ FALLBACK: FETCH BY EMAIL
      console.log("DEBUG-006: ID lookup failed — trying email:", userEmail);

      const { data: byEmail, error: byEmailError } = await supabase
        .from("tasker")
        .select("id, name, email, phone")
        .eq("email", userEmail)
        .maybeSingle();

      console.log("DEBUG-007: Result from email lookup:", byEmail, byEmailError);

      if (byEmail?.name) {
        taskerRow = byEmail;
      }
    }

    if (!taskerRow) {
      console.log("DEBUG-008: FAILED — taskerRow empty");
      alert("Tasker profile not found. Please complete signup.");
      return;
    }

    console.log("DEBUG-009: SUCCESS — taskerRow:", taskerRow);

    // 4️⃣ STORE TASKER DATA
    try {
      await AsyncStorage.multiSet([
        ["taskerId", taskerRow.id],
        ["taskerName", taskerRow.name],
        ["taskerFullname", taskerRow.name],
        ["taskerEmail", taskerRow.email ?? ""],
        ["taskerPhone", taskerRow.phone ?? ""],
      ]);
    } catch (e) {
      console.log("DEBUG-010: AsyncStorage error:", e);
    }

    console.log("DEBUG-011: Tasker data stored successfully");

    // 5️⃣ NAVIGATE
    router.push("/nav/nav2");
  };

  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>SAHLA</Text>

      <View style={styles.form}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your email"
          placeholderTextColor="rgba(255,255,255,0.6)"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Enter your password"
            placeholderTextColor="rgba(255,255,255,0.6)"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            <Ionicons
              name={showPassword ? "eye-off" : "eye"}
              size={20}
              color="#ccc"
              style={{ marginRight: 10 }}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={{ alignSelf: "flex-end", marginTop: 6 }}
          onPress={() => router.push("/tasker/resetPassword")}
        >
          <Text style={styles.signupLink}>Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.loginBtn} onPress={handleLogin}>
          <Text style={styles.loginText}>Log in</Text>
        </TouchableOpacity>

        <Text style={styles.signupText}>
          Don't have an account?{" "}
          <Text
            style={styles.signupLink}
            onPress={() => router.push("/tasker/signup")}
          >
            Sign up
          </Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#064E3B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 5,
  },
  title: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 30,
  },
  form: { width: "100%" },
  label: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 5,
    marginLeft: 5,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: "#fff",
    marginBottom: 10,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 25,
    marginBottom: 20,
  },
  passwordInput: {
    flex: 1,
    color: "#fff",
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  loginBtn: {
    backgroundColor: "#D1A700",
    borderRadius: 25,
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: 20,
  },
  loginText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  signupText: {
    color: "#ccc",
    textAlign: "center",
  },
  signupLink: {
    color: "#FCA311",
    fontWeight: "bold",
  },
});
