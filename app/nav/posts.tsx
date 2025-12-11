import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from "../../config/supabaseClient";
import BottomNavBar from "../../components/BottomNavBar";
import { getImageSourceWithFallback } from "../lib/imageUtils";
import plumber from "../../assets/plumber.jpg";

export default function Posts() {
  const router = useRouter();
  const STORAGE_BUCKET = "post";

  const [posts, setPosts] = useState([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const storedId = await AsyncStorage.getItem("clientId");
      const legacyId = await AsyncStorage.getItem("client_id");
      const userId = storedId || legacyId;

      if (!userId) {
        Alert.alert("Error", "No client ID found. Please sign in again.");
        return;
      }

      const { data: postsData, error } = await supabase
        .from("clientpost")
        .select(`
          id,
          title,
          description,
          pictures,
          status_id,
          status:status_id ( name )
        `)
        .eq("client_id", userId);

      if (error) {
        console.log("Supabase fetch error:", error);
      } else {
        console.log("Fetched posts:", postsData);
      }

      const normalized = (postsData || []).map((p: any) => {
        const resolved = resolvePicture(p.pictures ?? null);
        if (!resolved) {
          console.log("Picture unresolved:", {
            raw: p.pictures,
            id: p.id,
            cleaned: p.pictures ? cleanPath(p.pictures) : null,
          });
        }
        return { ...p, pictures: resolved };
      });

      setPosts(normalized);
    } catch (err) {
      console.log(err);
    }
  };

  const cleanPath = (value: string) => {
    const baseRegex = /https?:\/\/[^/]+\/storage\/v1\/object\/public\/post\//i;
    const withoutBase = value.replace(baseRegex, "");
    return withoutBase.replace(/^\/+/, "").replace(/^postpictures\//, "").replace(/^post\//, "");
  };

  const resolvePicture = (value: string | null) => {
    if (!value) return null;
    let cleanedUrl = value.split("blob:")[0].trim();
    cleanedUrl = cleanedUrl.replace("/postpictures/postpictures/", "/postpictures/").replace("/post/post/", "/post/");
    if (/^https?:\/\//i.test(cleanedUrl)) return cleanedUrl;
    const cleanedPath = cleanPath(cleanedUrl);
    const { data, error } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(cleanedPath);
    if (error) {
      console.log("getPublicUrl error:", { value, cleanedPath, error });
    }
    const publicUrl = data?.publicUrl || null;
    if (!publicUrl) {
      console.log("Missing public URL for picture value:", value, "cleaned:", cleanedPath, "data:", data);
    }
    return publicUrl;
  };

  const deletePost = async (postId: string) => {
    const { error } = await supabase.from("clientpost").delete().eq("id", postId);
    if (!error) {
      setPosts(posts.filter((p) => p.id !== postId));
    }
  };

  const getStatusStyle = (status: string) => {
    if (status === "Finished") {
      return { backgroundColor: "#E2F3E8", borderColor: "#5E9B73" };
    }
    if (status === "On work") {
      return { backgroundColor: "#FFF4E5", borderColor: "#D9A441" };
    }
    return { backgroundColor: "#E5F0FF", borderColor: "#4A7EBB" };
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace("/nav/nav1")}>
            <Ionicons name="arrow-back" size={26} color="#0C3A2D" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Posts</Text>
          <View style={{ width: 26 }} />
        </View>

        {/* POSTS */}
        {posts.map((item, index) => (
          <View key={index} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.title}</Text>

              <View
                style={[styles.statusPill, getStatusStyle(item.status?.name)]}
              >
                <Text style={styles.statusText}>
                  {item.status?.name || "Unknown"}
                </Text>
              </View>
            </View>

            {item.pictures ? (
              <Image
                source={getImageSourceWithFallback(item.pictures, plumber)}
                style={styles.postImage}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.cardDescription}>No picture</Text>
            )}

            <Text style={styles.cardDescription}>{item.description}</Text>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.push(`/postdetails?id=${item.id}`)}
              >
                <Text style={styles.primaryBtnText}>View details</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: "#B91C1C" }]}
                onPress={() =>
                  Alert.alert("Delete", "Delete this post?", [
                    { text: "Cancel" },
                    { text: "Delete", onPress: () => deletePost(item.id) },
                  ])
                }
              >
                <Text style={styles.primaryBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <TouchableOpacity
          style={styles.newPostBtn}
          onPress={() => router.push("/createpost/createpost")}
        >
          <Ionicons name="add-circle" size={22} color="#0C3A2D" />
          <Text style={styles.newPostText}>Create a new post</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomNavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#E6E6E6",
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#0C3A2D",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0C3A2D",
  },
  postImage: {
    width: "100%",
    height: 220,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#DADADA",
    overflow: "hidden",
  },
  cardDescription: {
    fontSize: 14,
    color: "#444",
    marginBottom: 12,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#0C3A2D",
    textTransform: "uppercase",
  },
  primaryBtn: {
    backgroundColor: "#0C3A2D",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  newPostBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    marginTop: 6,
  },
  newPostText: {
    color: "#0C3A2D",
    fontWeight: "bold",
    fontSize: 15,
  },
});
