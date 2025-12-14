import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from "../../config/supabaseClient";

export default function SignupTasker() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [profilePic, setProfilePic] = useState(null);
  const [idPic, setIdPic] = useState(null);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");

  const [form, setForm] = useState({
    phone: "",
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    city: "",
  });

  const pickImage = async (setter) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow access to your photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setter(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri, bucket, namePrefix) => {
    if (!uri) return null;

    const fileName = `${namePrefix}-${Date.now()}.jpg`;
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    const fileData = new Uint8Array(buffer);

    const { error } = await supabase.storage.from(bucket).upload(fileName, fileData, {
      contentType: "image/jpeg",
    });

    if (error) throw error;

    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return data.publicUrl;
  };

  useEffect(() => {
    const loadCategories = async () => {
      setCategoriesLoading(true);
      setCategoriesError("");

      try {
        // Pull available categories from Supabase so taskers pick from a predefined list.
        const { data, error } = await supabase.from("category").select("*");

        if (error) {
          throw error;
        }

        const normalized = (data || []).map((item, idx) => {
          const displayName =
            item?.name ??
            item?.title ??
            item?.label ??
            item?.category ??
            `Category ${idx + 1}`;

          return {
            id: item?.id || `${displayName}-${idx}`,
            name: displayName,
          };
        });

        setCategories(normalized);
      } catch (err) {
        console.log("Error fetching categories:", err);
        setCategoriesError("Unable to load categories right now.");
      } finally {
        setCategoriesLoading(false);
      }
    };

    loadCategories();
  }, []);

  const handleSignup = async () => {
    if (
      !form.phone ||
      !form.fullName ||
      !form.email ||
      !form.password ||
      !form.confirmPassword ||
      !category ||
      !form.city ||
      !profilePic ||
      !idPic
    ) {
      Alert.alert("Missing info", "Please fill all fields.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      Alert.alert("Password mismatch", "Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      // --------------------------
      // 1) Create user in Auth
      // --------------------------
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
      });

      if (error) {
        console.log("Signup error:", error);
        Alert.alert(error.message);
        return;
      }

      const userId = data.user?.id;
      if (!userId) {
        Alert.alert("Signup succeeded but no user ID was returned.");
        return;
      }

      console.log("Tasker user created:", userId);

      // --------------------------
      // 2) Upload images
      // --------------------------
      const profileUrl = await uploadImage(
        profilePic,
        "profile-pictures",
        `tasker-${userId}-profile`
      );

      const idUrl = await uploadImage(
        idPic,
        "id-pictures",
        `tasker-${userId}-id`
      );

      // --------------------------
      // 3) Insert tasker data
      // --------------------------
      const { error: insertError } = await supabase.from("tasker").insert([
        {
          id: userId,
          name: form.fullName,
          phone: form.phone,
          email: form.email,
          city: form.city,
          password: form.password, // consider hashing later
          category,
          description,
          profile_picture: profileUrl,
          idpicture: idUrl,
        },
      ]);

      if (insertError) {
        console.log("DB insert error:", insertError);
        Alert.alert(insertError.message);
        return;
      }

      // Cache local id
      await AsyncStorage.setItem("taskerId", userId);

      // --------------------------
      // 4) Send verification email
      // --------------------------
      await supabase.auth.resend({ type: "signup", email: form.email });

      Alert.alert(
        "Signup Complete",
        "Your tasker account has been created. Please verify your email.",
        [{ text: "OK", onPress: () => router.push("/tasker/taskLog") }]
      );

    } catch (err) {
      console.log("Unexpected error:", err);
      Alert.alert("Unexpected error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.logoContainer}>
        <Image source={require("../../assets/logo.png")} style={styles.logo} />
        <Text style={styles.appName}>SAHLA</Text>
      </View>

      <View style={styles.form}>
        {/* Phone */}
        <Text style={styles.label}>Phone</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter phone number"
          placeholderTextColor="#aaa"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(v) => setForm({ ...form, phone: v })}
        />

        {/* City */}
        <Text style={styles.label}>City / Wilaya</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your city"
          placeholderTextColor="#aaa"
          value={form.city}
          onChangeText={(v) => setForm({ ...form, city: v })}
        />

        {/* Full Name */}
        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your full name"
          placeholderTextColor="#aaa"
          value={form.fullName}
          onChangeText={(v) => setForm({ ...form, fullName: v })}
        />

        {/* Email */}
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your email"
          placeholderTextColor="#aaa"
          keyboardType="email-address"
          value={form.email}
          onChangeText={(v) => setForm({ ...form, email: v })}
        />

        {/* Password */}
        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Enter password"
            placeholderTextColor="#aaa"
            secureTextEntry={!showPassword}
            value={form.password}
            onChangeText={(v) => setForm({ ...form, password: v })}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
            <Ionicons name={showPassword ? "eye" : "eye-off"} size={20} color="#ccc" />
          </TouchableOpacity>
        </View>

        {/* Confirm Password */}
        <Text style={styles.label}>Confirm Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Confirm password"
            placeholderTextColor="#aaa"
            secureTextEntry={!showConfirmPassword}
            value={form.confirmPassword}
            onChangeText={(v) => setForm({ ...form, confirmPassword: v })}
          />
          <TouchableOpacity
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            style={styles.eyeIcon}
          >
            <Ionicons name={showConfirmPassword ? "eye" : "eye-off"} size={20} color="#ccc" />
          </TouchableOpacity>
        </View>

        {/* Category */}
        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryListContainer}>
          {categoriesLoading ? (
            <View style={styles.categoryStatusRow}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={styles.loadingText}>Loading categories...</Text>
            </View>
          ) : categoriesError ? (
            <Text style={styles.errorText}>{categoriesError}</Text>
          ) : categories.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryList}
            >
              {categories.map((c) => {
                const selected = category === c.name;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                    onPress={() => setCategory(c.name)}
                  >
                    <Text style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={styles.helperText}>No categories available yet.</Text>
          )}
        </View>
        <TextInput
          style={styles.input}
          placeholder="Select or type your category"
          placeholderTextColor="#aaa"
          value={category}
          onChangeText={setCategory}
        />

        {/* Description */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, { height: 100, textAlignVertical: "top" }]}
          placeholder="Describe your skills"
          placeholderTextColor="#aaa"
          multiline
          value={description}
          onChangeText={setDescription}
        />

        {/* Profile Picture */}
        <Text style={styles.label}>Profile Picture</Text>
        <TouchableOpacity style={styles.uploadBox} onPress={() => pickImage(setProfilePic)}>
          {profilePic ? (
            <Image source={{ uri: profilePic }} style={styles.imagePreview} />
          ) : (
            <Text style={styles.uploadText}>Tap to select profile picture</Text>
          )}
        </TouchableOpacity>

        {/* ID Picture */}
        <Text style={styles.label}>ID Picture</Text>
        <TouchableOpacity style={styles.uploadBox} onPress={() => pickImage(setIdPic)}>
          {idPic ? (
            <Image source={{ uri: idPic }} style={styles.imagePreview} />
          ) : (
            <Text style={styles.uploadText}>Tap to select ID picture</Text>
          )}
        </TouchableOpacity>

        {/* Signup Button */}
        <TouchableOpacity style={styles.nextButton} onPress={handleSignup} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextText}>Sign up</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0C3A2D" },
  content: { padding: 25 },
  logoContainer: { alignItems: "center", marginTop: 50, marginBottom: 30 },
  logo: { width: 100, height: 100 },
  appName: { color: "#fff", fontSize: 28, fontWeight: "700" },
  form: { width: "100%" },
  label: { color: "#fff", fontSize: 14, fontWeight: "500", marginTop: 10 },
  input: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: "#fff",
    marginTop: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  passwordContainer: { flexDirection: "row", alignItems: "center" },
  eyeIcon: { position: "absolute", right: 10 },
  uploadBox: {
    backgroundColor: "rgba(255,255,255,0.1)",
    height: 130,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  uploadText: { color: "#ccc" },
  imagePreview: { width: "100%", height: "100%", borderRadius: 8 },
  nextButton: {
    backgroundColor: "#C29A00",
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 25,
  },
  nextText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    textTransform: "uppercase",
  },
  categoryListContainer: { marginTop: 5, marginBottom: 8 },
  categoryStatusRow: { flexDirection: "row", alignItems: "center" },
  categoryList: { paddingVertical: 6 },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    backgroundColor: "rgba(255,255,255,0.08)",
    marginRight: 10,
  },
  categoryChipSelected: {
    backgroundColor: "#C29A00",
    borderColor: "#C29A00",
  },
  categoryChipText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  categoryChipTextSelected: { color: "#0C3A2D" },
  helperText: { color: "#ccc", fontSize: 12, marginTop: 4 },
  errorText: { color: "#FFB3B3", fontSize: 12, marginTop: 4 },
  loadingText: { color: "#fff", marginLeft: 8, fontSize: 12 },
});
