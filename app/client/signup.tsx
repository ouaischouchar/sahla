import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from "../../config/supabaseClient";

export default function Signup() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [form, setForm] = useState({
    phone: "",
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const handleSignup = async () => {
    if (!form.phone || !form.fullName || !form.email || !form.password || !form.confirmPassword) {
      alert("Please fill all fields");
      return;
    }

    if (form.password !== form.confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      // Create user in Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
      });

      if (error) {
        console.log("Signup error:", error);
        alert(error.message);
        return;
      }

      const userId = data.user?.id ?? data.session?.user?.id;
      if (!userId) {
        console.log("Signup succeeded but no user id returned");
        alert("Unable to complete signup. Please try again.");
        return;
      }

      console.log("User created in Auth with ID:", userId);

      // Insert additional data in table
      const { error: insertError } = await supabase.from("client").insert([
        {
          id: userId,
          phone: form.phone,
          fullName: form.fullName,
          email: form.email,
          password: form.password
        }
      ]);

      if (insertError) {
        console.log("Database insert error:", insertError);
        alert(insertError.message);
        return;
      }

      try {
        await AsyncStorage.setItem("clientId", userId);
      } catch (storageError) {
        console.log("Unable to cache clientId locally:", storageError);
      }

      console.log("User data successfully saved in 'client' table");
      alert("Account created successfully! please verify you,re email to be ale to log in");
      router.push("/client/clientLog");

    } catch (err) {
      console.log("Unexpected error:", err);
      alert("Unexpected error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Logo */}
      <View style={styles.logoContainer}>
        <Image source={require("../../assets/logo.png")} style={styles.logo} resizeMode="contain" />
        <Text style={styles.appName}>SAHLA</Text>
      </View>

      {/* Form */}
      <View style={styles.form}>
        <Text style={styles.label}>Phone</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter phone number"
          placeholderTextColor="rgba(255,255,255,0.5)"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(v) => setForm({ ...form, phone: v })}
        />

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your full name"
          placeholderTextColor="rgba(255,255,255,0.5)"
          value={form.fullName}
          onChangeText={(v) => setForm({ ...form, fullName: v })}
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your email"
          placeholderTextColor="rgba(255,255,255,0.5)"
          keyboardType="email-address"
          value={form.email}
          onChangeText={(v) => setForm({ ...form, email: v })}
        />

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Enter password"
            placeholderTextColor="rgba(255,255,255,0.5)"
            secureTextEntry={!showPassword}
            value={form.password}
            onChangeText={(v) => setForm({ ...form, password: v })}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
            <Ionicons name={showPassword ? "eye" : "eye-off"} size={20} color="#ccc" />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Confirm Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Confirm password"
            placeholderTextColor="rgba(255,255,255,0.5)"
            secureTextEntry={!showConfirmPassword}
            value={form.confirmPassword}
            onChangeText={(v) => setForm({ ...form, confirmPassword: v })}
          />
          <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeIcon}>
            <Ionicons name={showConfirmPassword ? "eye" : "eye-off"} size={20} color="#ccc" />
          </TouchableOpacity>
        </View>

        {/* NEXT Button */}
        <TouchableOpacity style={styles.nextButton} onPress={handleSignup} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextText}>signup</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0C3A2D",
  },
  content: {
    padding: 25,
    justifyContent: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginTop: 60,
    marginBottom: 40,
  },
  logo: {
    width: 90,
    height: 90,
  },
  appName: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "700",
    marginTop: 5,
  },
  form: {
    width: "100%",
  },
  label: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: "#fff",
    fontSize: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  eyeIcon: {
    position: "absolute",
    right: 10,
  },
  nextButton: {
    backgroundColor: "#C29A00",
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 30,
  },
  nextText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 16,
    textTransform: "uppercase",
  },
});
