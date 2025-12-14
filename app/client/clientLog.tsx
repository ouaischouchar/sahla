import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from "../../config/supabaseClient";
import { registerPushToken } from "../../utils/pushNotifications";

export default function TaskerLog() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const router = useRouter();

  const handleLogin = async () => {
    console.log("Trying to log in...");

    setEmailError("");
    setPasswordError("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      console.log("Login failed:", error.message);

      if (error.message.includes("Invalid login") || error.message.includes("Invalid email or password")) {
        if (!email && !password) {
          alert("Fill all input fields");
        } else if (!email) {
          alert("Email is required");
        } else if (!password) {
          alert("Password is required");
        } else {
          alert("Wrong email or password, try again");
        }
      }

      return;
    }

    const userId = data.user?.id;

    if (userId) {
      try {
        await AsyncStorage.setItem("clientId", userId);
      } catch (storageError) {
        console.log("Unable to cache clientId locally:", storageError);
      }

      console.log("Auth user id:", userId, "email:", data.user?.email);

      // -------- FETCH CLIENT BY ID ----------
      const { data: clientRow, error: clientError } = await supabase
        .from("client")
        .select("id, email, phone, fullName")
        .eq("id", userId)
        .maybeSingle();

      let finalClient = null;

      if (clientError) {
        console.log("Error fetching client by id:", clientError.message);
      } else if (clientRow) {
        finalClient = clientRow;
        console.log("Client table record (by id):", JSON.stringify(clientRow, null, 2));
      } else {
        console.log("No client row found by id; trying by email...");

        // -------- FETCH CLIENT BY EMAIL ----------
        const { data: clientByEmail, error: emailError } = await supabase
          .from("client")
          .select("id, email, phone, fullName")
          .eq("email", data.user?.email ?? "")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (emailError) {
          console.log("Error fetching client by email:", emailError.message);
        } else {
          finalClient = clientByEmail;
          console.log("Client table record (by email):", JSON.stringify(clientByEmail, null, 2));
        }
      }

      // ----------- DEBUG: PRINT EVERYTHING ----------
      console.log("----- CLIENT DEBUG START -----");
      console.log("User email used for login:", data.user?.email);
      console.log("Raw client object:", finalClient);

      if (finalClient) {
        console.log("Client ID:", finalClient.id);
        console.log("Client Email:", finalClient.email);
        console.log("Client Phone:", finalClient.phone);
        console.log("Client FullName:", finalClient.fullName);
      } else {
        console.log("No client record found in table!");
      }
      console.log("----- CLIENT DEBUG END -----");

      if (finalClient?.fullName) {
        console.log("FULL NAME:", finalClient.fullName);
      } else {
        console.log("FULL NAME NOT FOUND");
      }

      registerPushToken("client", userId).catch((err) =>
        console.log("registerPushToken client error:", err)
      );

      console.log("Login successful!");
      router.push("/nav/nav1");
    } else {
      console.log("Login succeeded but no user id returned");
    }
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
        <Text style={styles.label}>Email/Phone</Text>
        <TextInput
          style={[
            styles.input,
            emailError ? { borderWidth: 1, borderColor: "red" } : null,
          ]}
          placeholder="Enter your email"
          placeholderTextColor="rgba(255,255,255,0.6)"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setEmailError("");
          }}
        />

        <Text style={styles.label}>Password</Text>
        <View
          style={[
            styles.passwordContainer,
            passwordError ? { borderWidth: 1, borderColor: "red" } : null,
          ]}
        >
          <TextInput
            style={styles.passwordInput}
            placeholder="Enter your password"
            placeholderTextColor="rgba(255,255,255,0.6)"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={(text) => setPassword(text)}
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
          style={{ alignSelf: "flex-end" }}
          onPress={() => router.push("/client/resetPassword")}
        >
          <Text style={styles.forgot}>Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.loginBtn} onPress={handleLogin}>
          <Text style={styles.loginText}>Log in</Text>
        </TouchableOpacity>

        <View style={styles.dividerContainer}>
          <View style={styles.divider} />
          <Text style={styles.orText}>OR YOU CAN USE</Text>
          <View style={styles.divider} />
        </View>

        <TouchableOpacity
          style={styles.googleBtn}
          onPress={() => router.push("/google/googlelog")}
        >
          <Image
            source={require("../../assets/google.png")}
            style={{ width: 25, height: 25 }}
          />
        </TouchableOpacity>

        <Text style={styles.signupText}>
          Don't have an account?{" "}
          <Text
            style={styles.signupLink}
            onPress={() => router.push("/client/signup")}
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
  errorText: {
    color: "red",
    fontSize: 12,
    marginLeft: 10,
    marginBottom: 5,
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
    marginBottom: 5,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 25,
    marginBottom: 5,
  },
  passwordInput: {
    flex: 1,
    color: "#fff",
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  forgot: { color: "#fff", fontSize: 13, marginBottom: 20 },
  loginBtn: {
    backgroundColor: "#D1A700",
    borderRadius: 25,
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: 20,
  },
  loginText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  divider: { flex: 1, height: 1, backgroundColor: "#fff", opacity: 0.4 },
  orText: { color: "#fff", fontSize: 12, marginHorizontal: 8 },
  googleBtn: { alignItems: "center", marginBottom: 25 },
  signupText: { color: "#ccc", textAlign: "center" },
  signupLink: { color: "#FCA311", fontWeight: "bold" },
});
