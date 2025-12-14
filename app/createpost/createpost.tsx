import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import supabase from "../../config/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";

export default function CreatePost() {
  const router = useRouter();
  const STORAGE_BUCKET = "post";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [statuses, setStatuses] = useState<{ id: string; name: string }[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [city, setCity] = useState('');
  const [postCategory, setPostCategory] = useState('');

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageType, setImageType] = useState<string | null>(null);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStatuses, setLoadingStatuses] = useState(false);

  useEffect(() => {
    const fetchStatuses = async () => {
      setLoadingStatuses(true);
      try {
        const { data, error } = await supabase
          .from("status")
          .select("id, name")
          .order("name");
        if (error) {
          console.log("Error fetching statuses:", error);
        } else if (data) {
          setStatuses(data as { id: string; name: string }[]);
        }
      } catch (err) {
        console.log("Unexpected error fetching statuses:", err);
      } finally {
        setLoadingStatuses(false);
      }
    };

    fetchStatuses();
  }, []);

  // ==========================================================
  // IMAGE PICKER
  // ==========================================================
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please enable gallery access.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setImageType(result.assets[0].mimeType || null);
    }
  };

  // ==========================================================
  // IMAGE UPLOAD (ArrayBuffer, bucket "post")
  // ==========================================================
  const uploadImage = async () => {
    if (!imageUri) return { publicUrl: "", path: "" };

    try {
      const response = await fetch(imageUri);
      const arrayBuffer = await response.arrayBuffer();
      const fileData = new Uint8Array(arrayBuffer);

      const fileExt =
        (imageType && imageType.split("/").pop()) ||
        (imageUri.includes(".") ? imageUri.split(".").pop() : "jpg") ||
        "jpg";
      const fileName = `post-${Date.now()}.${fileExt}`;
      const filePath = `posts/${fileName}`;

      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, fileData, {
          contentType: imageType || "application/octet-stream",
          upsert: false,
        });

      if (error) {
        console.log("Upload error:", error);
        return { publicUrl: "", path: "" };
      }

      const { data: publicData, error: publicError } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(filePath);

      if (publicError) {
        console.log("getPublicUrl error:", publicError);
      }

      const publicUrl = publicData?.publicUrl || "";
      console.log("Uploaded image", { filePath, publicUrl });

      return { publicUrl, path: filePath };
    } catch (err) {
      console.log("Upload failed:", err);
      return { publicUrl: "", path: "" };
    }
  };

  // ==========================================================
  // CREATE POST
  // ==========================================================
  const createPost = async () => {
    if (!title || !description || !selectedStatus || !city.trim() || !postCategory.trim()) {
      return Alert.alert("Missing fields", "Please fill all fields.");
    }

    setLoading(true);

    try {
      // Retrieve stored client ID
      const storedId = await AsyncStorage.getItem("clientId");
      const oldId = await AsyncStorage.getItem("client_id");
      const clientId = storedId || oldId;

      if (!clientId) {
        Alert.alert("Error", "Client ID not found.");
        return;
      }

      // Upload image if selected
      const { publicUrl, path } = await uploadImage();

      // Use a UUID for status_id, otherwise set null to avoid invalid uuid errors
      const statusIdValue =
        selectedStatus && /^[0-9a-fA-F-]{36}$/.test(selectedStatus)
          ? selectedStatus
          : null;

      console.log("Create post payload", {
        clientId,
        title,
        description,
        statusIdValue,
        imagePath: path,
        publicUrl,
      });

      // Insert into Supabase (store path so we can always derive public URL)
      const { error } = await supabase.from("clientpost").insert([
        {
          client_id: clientId,
          title,
          description,
          city: city.trim(),
          category: postCategory.trim(),
          pictures: path || publicUrl || null,
          status_id: statusIdValue,
        },
      ]);

      if (error) {
        console.log(error);
        return Alert.alert("Error", "Failed to create post.");
      }

      Alert.alert("Success", "Post created successfully!", [
        { text: "OK", onPress: () => router.replace("/nav/nav1") },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ==========================================================
  // UI
  // ==========================================================
  return (
    <View style={styles.screen}>
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={26} color="#0C3A2D" />
          </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Post</Text>
        <View style={{ width: 26 }} />
      </View>

      {/* TITLE */}
        <Text style={styles.label}>Title</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter job title"
          value={title}
          onChangeText={setTitle}
        />

        {/* CITY */}
        <Text style={styles.label}>City / Wilaya</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter the city for this job"
          value={city}
          onChangeText={setCity}
        />

        {/* CATEGORY */}
        <Text style={styles.label}>Category</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter the category for this job"
          value={postCategory}
          onChangeText={setPostCategory}
        />

        {/* DESCRIPTION */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, { height: 120 }]}
          placeholder="Describe the job"
          value={description}
          onChangeText={setDescription}
          multiline
        />

        {/* STATUS PICKER */}
        <Text style={styles.label}>Status</Text>
        <TouchableOpacity style={styles.dropdown} onPress={() => setStatusModalVisible(true)}>
          <Text style={{ color: selectedStatus ? "#000" : "#888" }}>
            {selectedStatus
              ? statuses.find((s) => s.id === selectedStatus)?.name
              : loadingStatuses
              ? "Loading statuses..."
              : "Select status"}
          </Text>
          <Ionicons name="chevron-down" size={20} color="#0C3A2D" />
        </TouchableOpacity>

        {/* STATUS MODAL */}
        <Modal visible={statusModalVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalBox}>
              {statuses.map((status) => (
                <TouchableOpacity
                  key={status.id}
                  style={styles.modalItem}
                  onPress={() => {
                    setSelectedStatus(status.id);
                    setStatusModalVisible(false);
                  }}
                >
                  <Text style={styles.modalText}>{status.name}</Text>
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setStatusModalVisible(false)}
              >
                <Text style={styles.modalCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* IMAGE UPLOAD */}
        <Text style={styles.label}>Add Picture (optional)</Text>
        <TouchableOpacity style={styles.imageBtn} onPress={pickImage}>
          <Ionicons name="image" size={20} color="#0C3A2D" />
          <Text style={styles.imageBtnText}>Choose Image</Text>
        </TouchableOpacity>

        {imageUri && <Image source={{ uri: imageUri }} style={styles.previewImage} />}

        {/* CREATE BUTTON */}
        <TouchableOpacity style={styles.createBtn} onPress={createPost} disabled={loading}>
          <Text style={styles.createBtnText}>
            {loading ? "Creating..." : "Create Post"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

// ==========================================================
// STYLES
// ==========================================================
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#E6E6E6",
  },
  container: {
    padding: 20,
    paddingTop: 40,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#0C3A2D",
  },
  label: {
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 6,
    fontSize: 15,
    color: "#0C3A2D",
  },
  input: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    marginBottom: 15,
  },
  dropdown: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  imageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  imageBtnText: {
    color: "#0C3A2D",
    fontWeight: "600",
  },
  previewImage: {
    width: "100%",
    height: 200,
    marginTop: 10,
    borderRadius: 10,
  },
  createBtn: {
    backgroundColor: "#0C3A2D",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  createBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "80%",
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
  },
  modalItem: {
    paddingVertical: 12,
  },
  modalText: {
    fontSize: 16,
  },
  modalClose: {
    marginTop: 15,
    backgroundColor: "#0C3A2D",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  modalCloseText: {
    color: "#fff",
    fontWeight: "bold",
  },
});
