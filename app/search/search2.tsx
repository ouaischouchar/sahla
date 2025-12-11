import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, FlatList } from "react-native";
import React from "react";
import { Ionicons, Feather, AntDesign, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

export default function SearchResults() {
  const router = useRouter();

  const services = [
    { id: "1", name: "haya Cleaning", location: "Belouizdad", reviews: 115, rating: 4.7, hours: "1.2 hrs", price: "6500/hr", jobs: 42 },
    { id: "2", name: "seram Cleaning", location: "Bab Ezzouar", reviews: 115, rating: 4.7, hours: "1.2 hrs", price: "6500/hr", jobs: 42 },
    { id: "3", name: "dgh Cleaning", location: "Beraki", reviews: 115, rating: 4.7, hours: "1.2 hrs", price: "6500/hr", jobs: 42 },
    { id: "4", name: "deep Cleaning", location: "Hydra", reviews: 115, rating: 4.7, hours: "1.2 hrs", price: "6500/hr", jobs: 42 },
    { id: "5", name: "Palmcedar Cleaning", location: "El Biar", reviews: 115, rating: 4.7, hours: "1.2 hrs", price: "6500/hr", jobs: 42 },
  ];

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        

         <View style={styles.searchContainer}>
                    <Feather name="search" size={20} color="#999" style={{ marginHorizontal: 8 }}  />
                    <TextInput placeholder="Search..." style={styles.searchInput} />
                    <Ionicons name="filter-outline" size={20} color="#0C3A2D" style={{ marginHorizontal: 8 }} />
                  </View>

      
      </View>

    
      {/* RESULTS */}
      <FlatList
  data={services}
  keyExtractor={(item) => item.id}
  showsVerticalScrollIndicator={false}
  renderItem={({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push("/taskerprofile/tasker")}
    >
      {/* Title Row */}
      <View style={styles.cardHeader}>
        <MaterialIcons name="miscellaneous-services" size={28} color="#b0b0b0" />
        <Text style={styles.title}>{item.name}</Text>
        <AntDesign name="checkcircle" size={16} color="black" style={{ marginLeft: 4 }} />
        <View style={styles.rateRow}>
          <AntDesign name="star" size={16} color="gold" />
          <Text style={styles.rating}>{item.rating}</Text>
          <Text style={styles.reviews}>({item.reviews})</Text>
        </View>
      </View>

      {/* Details */}
      <View style={{ marginTop: 8 }}>
        <View style={styles.detailRow}>
          <Ionicons name="person" size={18} color="black" />
          <Text style={styles.detailText}>{item.location} • Closed</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="time" size={18} color="black" />
          <Text style={styles.detailText}>Starts @ {item.price} • Ⓒ {item.hours}</Text>
        </View>
        <View style={styles.detailRow}>
          <AntDesign name="checkcircleo" size={18} color="black" />
          <Text style={styles.detailText}>{item.jobs} similar jobs completed near you</Text>
        </View>
      </View>
    </TouchableOpacity>
  )}
/>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#e8e8e8", paddingTop: 40, paddingHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 15 },
   searchContainer: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', marginTop: 10, paddingHorizontal: 5 },
  searchInput: { flex: 1, height: 40, color: '#000' },
  resultText: { fontSize: 14, marginBottom: 10 },
  card: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 16, fontWeight: "bold", marginLeft: 8 },
  rateRow: { flexDirection: "row", alignItems: "center", marginLeft: "auto" },
  rating: { fontWeight: "bold", marginLeft: 4 },
  reviews: { marginLeft: 3, color: "#5a5a5a" },
  detailRow: { flexDirection: "row", alignItems: "center", marginVertical: 2 },
  detailText: { marginLeft: 6, fontSize: 13, color: "#3c3c3c" },
});
