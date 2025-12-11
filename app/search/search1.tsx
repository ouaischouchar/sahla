import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from "react-native";
import React from "react";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useRouter } from 'expo-router';

export default function Search1() {
    const router = useRouter();
  return (

    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      {/* 🔍 SEARCH BAR */}
     <View style={styles.searchContainer}>
                 <Feather name="search" size={20} color="#999" style={{ marginHorizontal: 8 }} onPress={() => router.push("/search/search2")} />
                 <TextInput placeholder="Search..." style={styles.searchInput}  />
                 <Ionicons name="filter-outline" size={20} color="#0C3A2D" style={{ marginHorizontal: 8 }} />
               </View>

        

      {/* 🟢 CATEGORIES SECTION */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Categories</Text>
        <TouchableOpacity>
          <Text style={styles.viewAll}>View all →</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 5 }}
      >
        {categories.map((c, i) => (
          <View key={i} style={styles.category}>
            <Ionicons name={c.icon} size={26} color="#fff" />
            <Text style={styles.categoryText}>{c.name}</Text>
          </View>
        ))}
      </ScrollView>

      {/* 🔥 POPULAR SEARCHES */}
      <Text style={styles.popularTitle}>Popular Searches</Text>

      <View style={styles.tagsContainer} >
        {popular.map((t, i) => (
          <TouchableOpacity key={i} style={styles.tag} onPress={() => router.push("/search/search2")}>
            <Text style={styles.tagText}>{t}</Text>
            <Feather name="arrow-up-right" size={14} color="#000" style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

// Dummy data
const categories = [
  { name: "ERY", icon: "shirt-outline" },
  { name: "PLUMBERY", icon: "construct-outline" },
  { name: "CLEANING", icon: "sparkles-outline" },
  { name: "HEALTH", icon: "heart-outline" },
  { name: "CONSTRUCTION", icon: "hammer-outline" },
  { name: "PAINTING", icon: "color-palette-outline" },
  { name: "DELIVERY", icon: "cube-outline" },
];

const popular = [
  "Popular Searches", "Popular", "clean",
  "Popular", "Popular Searches", "clean",
  "clean", "Popular",
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#D9D9D9", padding: 18 },

   searchContainer: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', marginTop: 10, paddingHorizontal: 5 },
  searchInput: { flex: 1, height: 40, color: '#000' },

  /* CATEGORIES */
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 28,
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#000" },
  viewAll: { fontSize: 13, fontWeight: "500", color: "#000" },

  category: {
    width: 85,
    height: 85,
    borderRadius: 50,
    backgroundColor: "#0C3A2D",
    borderWidth: 1,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  categoryText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 5,
    textAlign: "center"
  },

  /* POPULAR SEARCHES */
  popularTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 32,
    marginBottom: 12,
    color: "#000",
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 40,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEEEEE",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#CFCFCF",
  },
  tagText: { fontSize: 13, fontWeight: "500", color: "#000" },
});
