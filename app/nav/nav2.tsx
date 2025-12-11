import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
} from 'react-native';
import { BlurView } from 'expo-blur';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';

import BottomNavBar from '../../components/BottomNavBar';
import ahmed from "../../assets/ahmed.jpg";
import ali from "../../assets/ali.jpg";
import painter from "../../assets/painter.jpg";
import plumber from "../../assets/plumber.jpg";
import sara from "../../assets/sara.avif";
import trainer from "../../assets/trainer.jpg";
import p1 from "../../assets/paint1.jpeg";
import p2 from "../../assets/paint2.jpg";
import l2 from "../../assets/logo2.png";

const { width } = Dimensions.get('window');

export default function Nav1() {
  const router = useRouter();
  const [showNotifs, setShowNotifs] = useState(false);
  const [username, setUsername] = useState(''); // fullname
  const [loadingName, setLoadingName] = useState(true);

  useEffect(() => {
    const fetchFullName = async () => {
      console.log('DEBUG-001: Starting fullname fetch');

      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();

        if (userError) {
          console.log('DEBUG-002: Error getting current user:', userError.message);
        } else {
          console.log('DEBUG-003: User session found:', user);
        }

        let userId = user?.id;
        const storedId = await AsyncStorage.getItem('taskerId');
        const storedEmail = await AsyncStorage.getItem('taskerEmail');
        const cachedFullname = await AsyncStorage.getItem('taskerFullname');

        console.log('DEBUG-004: Stored values:', { storedId, storedEmail, cachedFullname });

        if (!userId && storedId) {
          console.log('DEBUG-005: No session userId, using storedId instead');
          userId = storedId;
        }

        if (cachedFullname) {
          console.log('DEBUG-006: Loaded fullname from cache:', cachedFullname);
          setUsername(cachedFullname);
        }

        const userEmail = user?.email ?? storedEmail ?? null;

        if (!userId) {
          console.log('DEBUG-007: No usable userId found. Cannot fetch fullname.');
          setLoadingName(false);
          return;
        }

        console.log('DEBUG-008: Fetching fullname via Supabase tasker table using ID:', userId);

        // Query 1 — lookup by ID
        const { data, error } = await supabase
          .from('tasker')
          .select('fullname, email, id')
          .eq('id', userId)
          .maybeSingle();

        console.log('DEBUG-009: Result from ID lookup:', data, 'Error:', error?.message);

        let fullnameRow = data;

        // If not found by ID → try searching by email
        if (!fullnameRow && userEmail) {
          console.log('DEBUG-010: ID lookup failed — trying email lookup for:', userEmail);

          const { data: byEmail, error: emailErr } = await supabase
            .from('tasker')
            .select('fullname, email, id')
            .eq('email', userEmail)
            .maybeSingle();

          console.log('DEBUG-011: Result from email lookup:', byEmail, 'Error:', emailErr?.message);

          if (!emailErr) fullnameRow = byEmail;
        }

        // If we successfully found a fullname
        if (fullnameRow?.fullname) {
          console.log('DEBUG-012: SUCCESS — fetched fullname:', fullnameRow.fullname);

          setUsername(fullnameRow.fullname);

          await AsyncStorage.setItem('taskerFullname', fullnameRow.fullname);
          if (fullnameRow.id) await AsyncStorage.setItem('taskerId', fullnameRow.id);
          if (fullnameRow.email) await AsyncStorage.setItem('taskerEmail', fullnameRow.email);
        } else {
          console.log('DEBUG-013: FAILED — fullnameRow is empty. userId:', userId, 'email:', userEmail);
        }
      } catch (err) {
        console.log('DEBUG-999: Unexpected error fetching fullname:', err);
        Alert.alert('Error', 'Unexpected error fetching username');
      } finally {
        console.log('DEBUG-014: Finished fullname fetch');
        setLoadingName(false);
      }
    };

    fetchFullName();
  }, []);

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Ionicons name="menu" size={28} color="#0C3A2D" />
          <Text style={styles.headerTitle}>HOME</Text>
          <TouchableOpacity onPress={() => setShowNotifs(true)}>
            <Ionicons name="notifications-outline" size={28} color="#0C3A2D" />
          </TouchableOpacity>
        </View>

        {/* GREETING + SEARCH */}
        <View style={styles.greetingContainer}>
          <Text style={styles.greeting}>HELLO THERE!</Text>
          <Text style={styles.username}>
            {loadingName ? 'Loading...' : username || 'User'}
          </Text>

          <View style={styles.searchContainer}>
            <Feather name="search" size={20} color="#999" style={{ marginHorizontal: 8 }} />
            <TextInput
              placeholder="Search..."
              style={styles.searchInput}
              onPress={() => router.push("/search/search1")}
            />
            <Ionicons name="filter-outline" size={20} color="#0C3A2D" style={{ marginHorizontal: 8 }} />
          </View>
        </View>

        {/* RECOMMENDED TASKERS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recommended Taskers</Text>
            <TouchableOpacity>
              <Text style={styles.viewAll} onPress={() => router.push("/recom/nav2")}>View all →</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {taskers.map((t, i) => (
              <View key={i} style={styles.card}>
                <Image source={t.image} style={styles.taskerImage} />
                <Text style={styles.cardName}>{t.name}</Text>
                <Text style={styles.cardDesc}>{t.desc}</Text>
                <Text style={styles.cardPrice}>PRICE: {t.price}</Text>

                <TouchableOpacity style={styles.viewMoreBtn}>
                  <Text style={styles.viewMoreText} onPress={() => router.push("/nav/nav2")}>VIEW MORE</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* CATEGORIES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <TouchableOpacity>
              <Text style={styles.viewAll} onPress={() => router.push("/nav/nav2")}>View all →</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categories.map((c, i) => (
              <View key={i} style={styles.category}>
                <Ionicons name={c.icon} size={28} color="#fff" onPress={() => router.push("/nav/nav2")} />
                <Text style={styles.categoryText}>{c.name}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* POST SECTION */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Taskers looking jobs</Text>
          {posts.map((post, i) => (
            <InstagramPost key={i} post={post} router={router} />
          ))}
        </View>
      </ScrollView>

      {/* Notifications */}
      <Modal visible={showNotifs} transparent animationType="fade">
        <TouchableOpacity
          style={styles.notifScreen}
          onPress={() => setShowNotifs(false)}
          activeOpacity={1}
        >
          <BlurView intensity={80} tint="light" style={styles.notifListBox}>
            <Text style={styles.notifTitle2}>Notifications</Text>
            {notifications.map((n, index) => (
              <TouchableOpacity
                key={index}
                style={styles.notifRow}
                onPress={() => {
                  setShowNotifs(false);
                  if (n.avatar === ahmed) router.push("/messengerie/ahmed");
                  else if (n.avatar === sara) router.push("/messengerie/sara");
                }}
              >
                <Image source={n.avatar} style={styles.notifAvatar} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.notifMsg2}>{n.msg}</Text>
                  <Text style={styles.notifTime2}>{n.time}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </BlurView>
        </TouchableOpacity>
      </Modal>
      <BottomNavBar />
    </View>
  );
}

// Instagram Post Component
const InstagramPost = ({ post, router }) => {
  const [expanded, setExpanded] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const handleScroll = (event) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setCurrentIndex(index);
  };

  return (
    <View style={styles.postContainer}>
      <View style={styles.postHeader}>
        <Image source={post.avatar} style={styles.postAvatar} />
        <Text style={styles.postName}>{post.name}</Text>
      </View>

      <FlatList
        data={post.images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, index) => index.toString()}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        renderItem={({ item }) => <Image source={item} style={styles.postImage} />}
      />

      <Text style={styles.imageCounter}>{currentIndex + 1} / {post.images.length}</Text>

      <Text style={styles.postDesc}>
        {post.description.length > 100
          ? expanded
            ? post.description
            : post.description.slice(0, 100) + "..."
          : post.description}
      </Text>

      {post.description.length > 100 && (
        <Text style={styles.seeMore} onPress={() => setExpanded(!expanded)}>
          {expanded ? "See less" : "See more"}
        </Text>
      )}

      <TouchableOpacity style={styles.hireBtn}>
        <Text style={styles.hireText} onPress={() => router.push("/nav/nav2")}>Hire Now</Text>
      </TouchableOpacity>
    </View>
  );
};

// ---- LOCAL DUMMY DATA ----
const taskers = [
  { name: 'Hassan', desc: 'Certified Plumber', price: '30 USD/HOUR', image: plumber },
  { name: 'Alex Chen', desc: 'Personal Trainer', price: '100 USD/HOUR', image: trainer },
  { name: 'Ahmed Feroun', desc: 'Certified Painter', price: '30 USD/HOUR', image: painter },
];

const categories = [
  { name: 'PLUMBING', icon: 'construct-outline' },
  { name: 'CLEANING', icon: 'sparkles-outline' },
  { name: 'HEALTH', icon: 'heart-outline' },
  { name: 'CONSTRUCTION', icon: 'hammer-outline' },
  { name: 'PAINTING', icon: 'color-palette-outline' },
];

const posts = [
  { name: 'Ahmed Salem', avatar: ahmed, images: [p1, p2], description: 'Professional plumber offering services for residential and commercial projects.' },
  { name: 'Sara Lee', avatar: sara, images: [p1, p2], description: 'I am looking for painting jobs in the downtown area...' },
  { name: 'Mohamed Ali', avatar: ali, images: [p1, p2], description: 'Certified electrician available for installations, repairs, and maintenance.' },
];

const notifications = [
  { msg: "Ahmed Salem is available this Sunday", time: "3 min ago", avatar: ahmed },
  { msg: "Sahla sent you 1000 DA for your service", time: "10 min ago", avatar: ali },
  { msg: "Your booking was completed successfully", time: "Yesterday", avatar: sara },
  { msg: "you have recieved your task this week nice job", time: "Yesterday", avatar: l2 },
];

// --- Styles ---
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  container: { flex: 1, backgroundColor: '#E6E6E6', paddingHorizontal: 16, paddingTop: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0C3A2D' },
  greetingContainer: { marginTop: 20 },
  greeting: { fontSize: 12, color: '#444' },
  username: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
  btnCatt: { backgroundColor: '#0C3A2D', borderRadius: 8, marginHorizontal: 10, marginTop: 6, alignItems: 'center', paddingVertical: 6 },
  searchContainer: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', marginTop: 10, paddingHorizontal: 5 },
  searchInput: { flex: 1, height: 40, color: '#000' },
  section: { marginTop: 25, marginBottom: 40 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0C3A2D' },
  viewAll: { color: '#0C3A2D', fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 15, marginRight: 12, width: 180, paddingBottom: 10, overflow: 'hidden' },
  taskerImage: { width: '100%', height: 120, borderTopLeftRadius: 15, borderTopRightRadius: 15 },
  cardName: { fontWeight: 'bold', fontSize: 14, marginHorizontal: 10, marginTop: 5 },
  cardDesc: { fontSize: 12, marginHorizontal: 10, color: '#555' },
  cardPrice: { fontSize: 12, marginHorizontal: 10, color: '#0C3A2D', fontWeight: '600' },
  viewMoreBtn: { backgroundColor: '#0C3A2D', borderRadius: 8, marginHorizontal: 10, marginTop: 6, alignItems: 'center', paddingVertical: 6 },
  viewMoreText: { color: '#fff', fontWeight: '600' },
  category: { backgroundColor: '#0C3A2D', borderRadius: 50, width: 70, height: 70, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  categoryText: { color: '#fff', fontSize: 10, marginTop: 5, textAlign: 'center' },
  postContainer: { backgroundColor: '#fff', borderRadius: 15, marginBottom: 20, marginTop: 15, overflow: 'hidden', position: 'relative' },
  postHeader: { flexDirection: 'row', alignItems: 'center', padding: 10 },
  postAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 10 },
  postName: { fontWeight: 'bold', color: '#0C3A2D', fontSize: 14 },
  postImage: { width: width - 32, height: 250, resizeMode: 'cover' },
  imageCounter: { position: 'absolute', top: 70, right: 10, color: '#fff', fontWeight: 'bold', backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  postDesc: { padding: 10, color: '#444' },
  seeMore: { color: '#1a73e8', paddingHorizontal: 10, marginBottom: 10 },
  hireBtn: { backgroundColor: '#FFBA00', marginHorizontal: 10, borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginBottom: 10 },
  hireText: { fontWeight: 'bold', color: '#fff' },
  notifScreen: { flex: 1, backgroundColor: "rgba(0,0,0,0.15)", justifyContent: "flex-start", paddingTop: 60, paddingHorizontal: 10 },
  notifListBox: { width: "100%", borderRadius: 20, overflow: "hidden", padding: 14 },
  notifTitle2: { fontSize: 18, fontWeight: "bold", marginBottom: 12, color: "#0C3A2D", textAlign: "center" },
  notifRow: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.65)", marginBottom: 10, borderRadius: 15, padding: 10 },
  notifAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
  notifMsg2: { fontWeight: "600", color: "#000", fontSize: 14 },
  notifTime2: { fontSize: 11, color: "#5C5C5C", marginTop: 2 },
});
