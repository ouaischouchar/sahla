import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet, TextInput, ScrollView, Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from "../../config/supabaseClient";
import { useAuthStore } from "../tasker/store"; 

export default function UploadScreen() {
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [idPic, setIdPic] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [other, setOther] = useState("");

  const router = useRouter();

  const taskerIdFromStore = useAuthStore((state) => state.taskerId);
  const setTaskerId = useAuthStore((state) => state.setTaskerId);
  const [taskerId, setTaskerIdState] = useState<string | null>(taskerIdFromStore);

  useEffect(() => {
    const loadId = async () => {
      if (taskerIdFromStore) {
        setTaskerIdState(taskerIdFromStore);
        return;
      }
      const cached = await AsyncStorage.getItem("taskerId");
      if (cached) {
        setTaskerIdState(cached);
        setTaskerId(cached);
      }
    };
    loadId();
  }, [taskerIdFromStore, setTaskerId]);

  const pickImage = async (setImage: (uri: string) => void) => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const uploadToSupabase = async (fileUri: string, bucket: string, prefix: string) => {
    const fileName = `${prefix}-${Date.now()}.jpg`;
    const file = await fetch(fileUri);
    const blob = await file.blob();

    const { data, error } = await supabase.storage.from(bucket).upload(fileName, blob, {
      contentType: "image/jpeg",
    });

    if (error) throw error;

    const publicURL = supabase.storage.from(bucket).getPublicUrl(fileName).data.publicUrl;
    return publicURL;
  };

  const handleSubmit = async () => {
    if (!profilePic || !idPic || !category) {
      Alert.alert("Error", "Please complete all fields and upload images");
      return;
    }

    if (!taskerId) {
      Alert.alert("Error", "Tasker ID missing. Please log in again.");
      return;
    }

    try {
      // Upload images
      const profileUrl = await uploadToSupabase(profilePic, "profile-pictures", `tasker-${taskerId}-profile`);
      const idUrl = await uploadToSupabase(idPic, "id-pictures", `tasker-${taskerId}-id`);

      // Insert into DB
      const { error } = await supabase
        .from("tasker")
        .update({
          category: category,
          description: other,
          profile_picture: profileUrl,
          idpicture: idUrl,
        })
        .eq("id", taskerId);

      if (error) throw error;

      Alert.alert("Success", "Account has been successfully created!");
      router.push("/nav/nav1");
    } catch (err: any) {
      Alert.alert("Upload error", err.message);
      console.log("ƒ?O Upload error:", err);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>ADD profile picture</Text>
      <TouchableOpacity style={styles.uploadBox} onPress={() => pickImage(setProfilePic)}>
        {profilePic ? <Image source={{ uri: profilePic }} style={styles.imagePreview} /> : <Text style={styles.uploadText}>add profile picture here</Text>}
      </TouchableOpacity>

      <Text style={styles.label}>ADD ID</Text>
      <TouchableOpacity style={styles.uploadBox} onPress={() => pickImage(setIdPic)}>
        {idPic ? <Image source={{ uri: idPic }} style={styles.imagePreview} /> : <Text style={styles.uploadText}>add ID picture here</Text>}
      </TouchableOpacity>

      <Text style={styles.label}>Choose category</Text>
      <TextInput style={styles.input} placeholder="select category" placeholderTextColor="rgba(255,255,255,0.5)" value={category} onChangeText={setCategory} />

      <Text style={styles.label}>If others</Text>
      <TextInput style={styles.input} placeholder="type here..." placeholderTextColor="rgba(255,255,255,0.5)" value={other} onChangeText={setOther} />

      <TouchableOpacity style={styles.button} onPress={handleSubmit}>
        <Text style={styles.buttonText}>Sign-up</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0C3A2D" },
  content: { padding: 25 },
  label: { color: "#fff", fontWeight: "600", marginTop: 15, marginBottom: 8 },
  uploadBox: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  uploadText: { color: "#ccc" },
  imagePreview: { width: "100%", height: "100%", borderRadius: 8 },
  input: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: "#fff",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  button: {
    backgroundColor: "#C29A00",
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 30,
  },
  buttonText: { color: "#fff", textAlign: "center", fontWeight: "bold", fontSize: 16 },
});
