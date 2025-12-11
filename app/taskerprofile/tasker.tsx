import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from "react-native";
import { Ionicons, Feather } from "@expo/vector-icons";
import c1 from "../../assets/c1.jpg";
import c2 from "../../assets/c2.jpg";
import c3 from "../../assets/c3.jpg";
import c4 from "../../assets/c4.jpg";
import c5 from "../../assets/c5.jpg";
import haya from "../../assets/haya.png";

export default function ProviderProfile() {
  const [tab, setTab] = useState("info"); // info | reviews

  return (
    <View style={styles.container}>
      {/* 🔙 HEADER */}
      <View style={styles.header}>
        <TouchableOpacity>
          <Ionicons name="arrow-back" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>HayaCLEAN</Text>
        <Feather name="check-circle" size={20} color="#000" style={styles.verifyIcon} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
        {/* 🧾 PROFILE CARD */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <Image source={haya} style={styles.avatar} />
            
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.name}>HayaCLEAN</Text>
              <Text style={styles.rating}>4.7 (115 Reviews)</Text>
              <Text style={styles.location}>Bab Ezzouar • Available</Text>
              <Text style={styles.jobs}>2 similar jobs completed near you</Text>
            </View>
          </View>

          {/* BUTTONS */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.btnMessage}>
              <Text style={styles.btnTextWhite}>Message</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnHire}>
              <Text style={styles.btnTextDark}>Hire</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 🟢 TABS */}
        <View style={styles.tabRow}>
  <TouchableOpacity onPress={() => setTab("info")}>
    <Text style={[styles.tab, tab === "info" && styles.activeTab]}>Tasker Info</Text>
  </TouchableOpacity>
  <TouchableOpacity onPress={() => setTab("reviews")}>
    <Text style={[styles.tab, tab === "reviews" && styles.activeTab]}>Reviews</Text>
  </TouchableOpacity>
</View>


        {/* 📌 TAB CONTENT */}
        {tab === "info" ? <TaskerInfoView /> : <ReviewsView />}
      </ScrollView>
    </View>
  );
}

function TaskerInfoView() {
  return (
    <View style={{ marginTop: 18 }}>
      {/* ABOUT */}
      <Text style={styles.sectionTitle}>About HayaCLEAN</Text>
      <Text style={styles.aboutText}>
        HayaCLEAN offers high-quality residential and commercial cleaning services using
        professional equipment and eco-friendly products. Our trained and reliable staff ensures
        homes and businesses remain spotless, sanitized, and refreshed — delivering comfort and
        satisfaction every time.
      </Text>
      <TouchableOpacity style={{ marginTop: 4 }}>
        <Text style={styles.viewAll}>View all </Text>
      </TouchableOpacity>

      {/* PORTFOLIO */}
      <Text style={[styles.sectionTitle, { marginTop: 28 }]}>Portfolio</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ marginTop: 10 }}>
        <Image source={c1} style={styles.portfolioImg} />
        <Image source={c2} style={styles.portfolioImg} />
        <Image source={c3} style={[styles.portfolioImg, { marginRight: 0 }]} />
         <Image source={c4} style={styles.portfolioImg} />
          <Image source={c5} style={styles.portfolioImg} />
      </ScrollView>
    </View>
  );
}

function ReviewsView() {
  return (
    <View style={{ marginTop: 20 }}>
      {REVIEWS.map((r, i) => (
        <View key={i} style={styles.reviewItem}>
          <Text style={styles.reviewName}>{r.name}</Text>
          <View style={styles.reviewRow}>
            <View style={{ flexDirection: "row" }}>
              {Array.from({ length: 5 }).map((_, idx) => (
                <Ionicons
                  key={idx}
                  name="star"
                  size={16}
                  color={idx < r.stars ? "#0C3A2D" : "#c7c7c7"}
                />
              ))}
            </View>
            <Feather name="heart" size={18} color="#555" />
          </View>

          <Text style={styles.reviewText}>
            From start to finish, the experience was truly exceptional. The team was punctual,
            incredibly professional, and extremely detail-oriented.
          </Text>
        </View>
      ))}

      <TouchableOpacity style={{ marginTop: 10 }}>
        <Text style={styles.viewAllCenter}>View all 115 reviews</Text>
      </TouchableOpacity>
    </View>
  );
}

const REVIEWS = [
  { name: "Mohamed samer", stars: 5 },
  { name: "Mohamed samer", stars: 5 },
  { name: "Mohamed samer", stars: 4 },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  /* HEADER */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 45,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#000000ff",
    marginLeft: 14,
  },
  verifyIcon: { marginTop: 2 },

  /* PROFILE CARD */
  card: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    paddingBottom: 26,
  },
  topRow: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 50,
    backgroundColor: "#0C3A2D",
  },
  name: { fontSize: 18, fontWeight: "700", color: "#000" },
  rating: { fontSize: 13, color: "#444", marginTop: 3 },
  location: { fontSize: 13, color: "#444", marginTop: 1 },
  jobs: { fontSize: 12, color: "#777", marginTop: 4 },

  actionRow: { flexDirection: "row", marginTop: 16, gap: 10 },
  btnMessage: {
    flex: 1,
    height: 42,
    backgroundColor: "#0C3A2D",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  btnHire: {
    flex: 1,
    height: 42,
    backgroundColor: "#A5E6C9",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  btnTextWhite: { color: "#fff", fontWeight: "700", fontSize: 15 },
  btnTextDark: { color: "#000", fontWeight: "700", fontSize: 15 },

 tabRow: {
  flexDirection: "row",
  justifyContent: "center", // center tabs horizontally
  alignItems: "center",
  marginTop: 24,
  borderBottomWidth: 0,       // subtle line below all tabs
  
},

tab: {
  fontSize: 16,
  fontWeight: "600",
  color: "#888",              // inactive tab color
  paddingVertical: 10,
  paddingHorizontal: 24,      // spacing between tabs
},

activeTab: {
  color: "#0C3A2D",           // active tab text color
  borderBottomWidth: 5,       // underline
  borderRadius:5,
  borderBottomColor: "#0C3A2D",
  fontWeight: "700",
},

  /* INFO TAB */
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#000", marginHorizontal: 18 },
  aboutText: {
    fontSize: 14,
    color: "#444",
    lineHeight: 21,
    marginHorizontal: 18,
    marginTop: 8,
  },
  viewAll: { fontSize: 13, color: "#000", marginLeft: 18, marginTop: 2 },

  portfolioImg: {
    width: 110,
    height: 110,
    borderRadius: 14,
    marginLeft: 18,
    marginRight: 14,
  },

  /* REVIEWS TAB */
  reviewItem: { marginBottom: 18 },
  reviewName: { marginLeft: 18, fontSize: 15, fontWeight: "700", color: "#000" },
  reviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 18,
    marginTop: 6,
    alignItems: "center",
  },
  reviewText: {
    fontSize: 13.5,
    color: "#333",
    lineHeight: 20,
    marginHorizontal: 18,
    marginTop: 8,
  },
  viewAllCenter: {
    fontSize: 14,
    color: "#000",
    textAlign: "center",
    marginBottom: 30,
  },
});
