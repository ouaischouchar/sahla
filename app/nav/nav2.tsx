import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { BlurView } from 'expo-blur';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';
import { SvgUri } from 'react-native-svg';

import TaskerBottomNavBar from '../../components/TaskerBottomNavBar';
import TaskerDrawer from '../../components/TaskerDrawer';

import ahmed from '../../assets/ahmed.jpg';
import ali from '../../assets/ali.jpg';
import sara from '../../assets/sara.avif';
import l2 from '../../assets/logo2.png';

type ClientPost = {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
};

export default function Nav1() {
  const router = useRouter();

  const [showNotifs, setShowNotifs] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const [username, setUsername] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [loadingName, setLoadingName] = useState(true);
  const [language, setLanguage] = useState<'en' | 'ar'>('en');

  const [categories, setCategories] = useState<
    { id: string; name: string; logo: string | null; isSvg: boolean }[]
  >([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState('');

  const [clientPosts, setClientPosts] = useState<ClientPost[]>([]);
  const [clientPostsLoading, setClientPostsLoading] = useState(false);
  const [clientPostsError, setClientPostsError] = useState('');
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({});

  const categoryLogoColor = '#fff';

  /* -------------------- CATEGORY HELPERS -------------------- */

  const resolveCategoryLogo = (value: string | null) => {
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) return value;

    const cleaned = value.replace(/^rtasker\//i, '').replace(/^\/+/, '');
    const { data } = supabase.storage.from('rtasker').getPublicUrl(cleaned);
    return data?.publicUrl || null;
  };

  const decorateLogo = (value: string | null) => {
    const resolved = resolveCategoryLogo(value);
    const isSvg = resolved?.toLowerCase().includes('.svg') ?? false;
    return { resolved, isSvg };
  };

  /* -------------------- POST HELPERS -------------------- */

  const resolveClientPicture = (value: string | null) => {
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) return value;

    const cleaned = value
      .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/post\//i, '')
      .replace(/^postpictures\//i, '')
      .replace(/^post\//i, '')
      .replace(/^\/+/, '');

    const { data } = supabase.storage.from('post').getPublicUrl(cleaned);
    return data?.publicUrl ?? null;
  };

  const resolveProfilePicture = (value: string | null) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;

    // Handle paths that already contain bucket info
    const storageMatch = trimmed.match(
      /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/i
    );
    if (storageMatch) {
      const [, bucket, path] = storageMatch;
      const cleanedPath = path.replace(/^\/+/, '');
      const { data } = supabase.storage.from(bucket).getPublicUrl(cleanedPath);
      return data?.publicUrl ?? trimmed;
    }

    // Fallback assuming the common bucket name
    const cleaned = trimmed.replace(/^profile-pictures\//i, '').replace(/^\/+/, '');
    const { data } = supabase.storage.from('profile-pictures').getPublicUrl(cleaned);
    return data?.publicUrl ?? trimmed;
  };

  /* -------------------- FETCH TASKER NAME -------------------- */

  const fetchFullName = useCallback(async () => {
    setLoadingName(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const storedId = await AsyncStorage.getItem('taskerId');
      const storedEmail = await AsyncStorage.getItem('taskerEmail');
      const cachedName = await AsyncStorage.getItem('taskerName');
      const cachedProfile = await AsyncStorage.getItem('taskerProfilePic');
      const storedLang = await AsyncStorage.getItem('appLang');

      if (cachedName) setUsername(cachedName);
      if (storedEmail) setUserEmail(storedEmail);
      if (cachedProfile) setProfilePic(cachedProfile);
      if (storedLang === 'en' || storedLang === 'ar') setLanguage(storedLang);

      const userId = user?.id || storedId;
      if (!userId) {
        setLoadingName(false);
        return;
      }

      const { data } = await supabase
        .from('tasker')
        .select('name, email, profile_picture')
        .eq('id', userId)
        .maybeSingle();

      if (data?.name) {
        setUsername(data.name);
        if (data.email) setUserEmail(data.email);

        const resolvedProfile = resolveProfilePicture(data.profile_picture ?? null);
        setProfilePic(resolvedProfile || null);

        await AsyncStorage.multiSet([
          ['taskerName', data.name],
          ['taskerFullname', data.name],
          ['taskerId', userId],
          ['taskerEmail', data.email || storedEmail || ''],
          ['taskerProfilePic', resolvedProfile || ''],
        ]);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to load user info');
    } finally {
      setLoadingName(false);
    }
  }, []);

  const changeLanguage = async (lang: 'en' | 'ar') => {
    setLanguage(lang);
    await AsyncStorage.setItem('appLang', lang);
  };

  /* -------------------- FETCH CATEGORIES -------------------- */

  const fetchCategories = useCallback(async (limit?: number) => {
    setCategoriesLoading(true);
    setCategoriesError('');

    try {
      const query = supabase.from('category').select('id, category, logo');
      const { data, error } = limit ? await query.limit(limit) : await query;

      if (error) {
        setCategoriesError('Unable to load categories');
        setCategories([]);
        return;
      }

      const mapped = (data || []).map((item, idx) => {
        const logoInfo = decorateLogo(item.logo);
        return {
          id: item.id || `${idx}`,
          name: item.category || 'Category',
          logo: logoInfo.resolved,
          isSvg: logoInfo.isSvg,
        };
      });

      setCategories(mapped);
    } catch {
      setCategoriesError('Unable to load categories');
      setCategories([]);
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  /* -------------------- FETCH CLIENT POSTS -------------------- */

  const fetchClientPosts = useCallback(async () => {
    setClientPostsLoading(true);
    setClientPostsError('');

    try {
      console.log('Fetching client posts from Supabase...');
      const { data: sessionData } = await supabase.auth.getSession();
      console.log('Current session user =>', sessionData.session?.user?.id ?? 'none');

      const { data, error } = await supabase
        .from('clientpost')
        .select('id, title, description, pictures, client_id', { count: 'exact' })
        .order('id', { ascending: false });

      console.log('clientpost response =>', {
        count: data?.length ?? 0,
        error,
        sample: data?.slice?.(0, 2) ?? data,
      });

      if (error) {
        setClientPostsError(`Unable to load client posts: ${error.message}`);
        setClientPosts([]);
        return;
      }

      const mapped: ClientPost[] =
        data?.map((item: any, idx: number) => ({
          id: item.id || `${idx}`,
          title: item.title || 'Client request',
          description: item.description || '',
          imageUrl: resolveClientPicture(item.pictures ?? null),
        })) ?? [];

      setClientPosts(mapped);
    } catch {
      console.log('clientpost fetch threw an exception');
      setClientPostsError('Unable to load client posts');
      setClientPosts([]);
    } finally {
      setClientPostsLoading(false);
    }
  }, []);

  /* -------------------- AUTH CHECK -------------------- */

  useEffect(() => {
    const ensureAuthenticated = async () => {
      const { data } = await supabase.auth.getSession();
      const storedId = await AsyncStorage.getItem('taskerId');

      if (!data.session && !storedId) {
        router.replace('/tasker/taskLog');
        return;
      }
    };

    ensureAuthenticated();
    fetchFullName();
    fetchCategories(5);
    fetchClientPosts();
  }, [fetchFullName, fetchCategories, fetchClientPosts, router]);

  /* -------------------- LOGOUT -------------------- */

  const handleLogout = async () => {
    await supabase.auth.signOut();
    await AsyncStorage.multiRemove([
      'taskerId',
      'taskerEmail',
      'taskerFullname',
      'taskerName',
      'taskerPhone',
      'taskerProfilePic',
    ]);
    setShowMenu(false);
    router.replace('/tasker/taskLog');
  };

  /* -------------------- UI -------------------- */

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 200 }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setShowMenu(true)}>
            <Ionicons name="menu" size={28} color="#0C3A2D" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>HOME</Text>
          <TouchableOpacity onPress={() => setShowNotifs(true)}>
            <Ionicons name="notifications-outline" size={28} color="#0C3A2D" />
          </TouchableOpacity>
        </View>

        {/* GREETING */}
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
              onPress={() => router.push('/search/search1')}
            />
            <Ionicons name="filter-outline" size={20} color="#0C3A2D" style={{ marginHorizontal: 8 }} />
          </View>
        </View>

        {/* CATEGORIES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <Text
              style={styles.viewAll}
              onPress={() => router.push('/nav/categories')}
            >
              View all
            </Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categoriesLoading ? (
              <View style={styles.categoryLoadingBox}>
                <ActivityIndicator color="#0C3A2D" />
                <Text style={styles.categoryLoadingText}>Loading...</Text>
              </View>
            ) : categoriesError ? (
              <Text style={styles.categoryLoadingText}>{categoriesError}</Text>
            ) : (
              categories.map((c) => (
                <View key={c.id} style={styles.category}>
                  {c.logo ? (
                    c.isSvg ? (
                      <SvgUri uri={c.logo} width={30} height={30} fill={categoryLogoColor} />
                    ) : (
                      <Image
                        source={{ uri: c.logo }}
                        style={[styles.categoryLogo, { tintColor: categoryLogoColor }]}
                      />
                    )
                  ) : (
                    <Ionicons name="grid-outline" size={28} color="#fff" />
                  )}
                  <Text style={styles.categoryText}>{c.name}</Text>
                </View>
              ))
            )}
          </ScrollView>
        </View>

        {/* CLIENT POSTS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Clients need help</Text>
          </View>

          {clientPostsLoading ? (
            <View style={styles.categoryLoadingBox}>
              <ActivityIndicator color="#0C3A2D" />
              <Text style={styles.categoryLoadingText}>Loading requests...</Text>
            </View>
          ) : clientPostsError ? (
            <Text style={styles.categoryLoadingText}>{clientPostsError}</Text>
          ) : clientPosts.length === 0 ? (
            <Text style={styles.categoryLoadingText}>No requests yet.</Text>
          ) : (
            clientPosts.map((post) => {
              const isExpanded = !!expandedPosts[post.id];
              const text = post.description || 'No description provided.';
              const limit = 120;
              const isLong = text.length > limit;
              const displayText = isExpanded || !isLong ? text : `${text.slice(0, limit).trim()}...`;

              return (
                <View key={post.id} style={styles.clientCard}>
                  <View style={styles.clientHeader}>
                    <View style={styles.clientAvatar}>
                      <Ionicons name="person" size={16} color="#fff" />
                    </View>
                    <View style={styles.clientHeaderInfo}>
                      <Text style={styles.clientName}>Client request</Text>
                      <Text style={styles.clientSub}>Needs help</Text>
                    </View>
                  </View>

                  {post.imageUrl ? (
                    <Image source={{ uri: post.imageUrl }} style={styles.clientImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.clientImage, styles.clientImagePlaceholder]}>
                      <Ionicons name="image-outline" size={28} color="#9CA3AF" />
                    </View>
                  )}

                  <View style={styles.clientBody}>
                    <Text style={styles.clientTitle}>{post.title}</Text>
                    <Text style={styles.clientDesc}>
                      {displayText}{' '}
                      {isLong ? (
                        <Text
                          style={styles.showMore}
                          onPress={() =>
                            setExpandedPosts((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                          }
                        >
                          {isExpanded ? 'show less' : 'show more'}
                        </Text>
                      ) : null}
                    </Text>

                    <TouchableOpacity
                      style={styles.applyBtn}
                      onPress={() => router.push(`/postdetails?id=${post.id}`)}
                    >
                      <Text style={styles.applyBtnText}>APPLY NOW</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* NOTIFICATIONS */}
      <Modal visible={showNotifs} transparent animationType="fade">
        <TouchableOpacity
          style={styles.notifScreen}
          onPress={() => setShowNotifs(false)}
          activeOpacity={1}
        >
          <BlurView intensity={80} tint="light" style={styles.notifListBox}>
            <Text style={styles.notifTitle2}>Notifications</Text>
            {notifications.map((n, i) => (
              <View key={i} style={styles.notifRow}>
                <Image source={n.avatar} style={styles.notifAvatar} />
                <View>
                  <Text style={styles.notifMsg2}>{n.msg}</Text>
                  <Text style={styles.notifTime2}>{n.time}</Text>
                </View>
              </View>
            ))}
          </BlurView>
        </TouchableOpacity>
      </Modal>

      <TaskerDrawer
        visible={showMenu}
        username={username || 'Tasker'}
        email={userEmail || 'Signed in'}
        avatarUrl={profilePic || undefined}
        language={language}
        onChangeLanguage={changeLanguage}
        onPressAccount={() => {
          setShowMenu(false);
          router.push('/tasker/account');
        }}
        onClose={() => setShowMenu(false)}
        onLogout={handleLogout}
      />

      <TaskerBottomNavBar />
    </View>
  );
}

/* -------------------- NOTIFICATIONS -------------------- */

const notifications = [
  { msg: 'Ahmed Salem is available this Sunday', time: '3 min ago', avatar: ahmed },
  { msg: 'Sahla sent you 1000 DA for your service', time: '10 min ago', avatar: ali },
  { msg: 'Your booking was completed successfully', time: 'Yesterday', avatar: sara },
  { msg: 'Weekly task received', time: 'Yesterday', avatar: l2 },
];

/* -------------------- STYLES -------------------- */

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  container: { paddingHorizontal: 16, paddingTop: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0C3A2D' },
  greetingContainer: { marginTop: 20 },
  greeting: { fontSize: 12, color: '#444' },
  username: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
  searchContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  searchInput: { flex: 1, height: 40 },
  section: { marginTop: 30 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0C3A2D' },
  viewAll: { color: '#0C3A2D', fontWeight: '600' },
  category: {
    backgroundColor: '#0C3A2D',
    borderRadius: 50,
    width: 70,
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  categoryText: { color: '#fff', fontSize: 10, marginTop: 5 },
  categoryLogo: { width: 30, height: 30 },
  categoryLoadingBox: { flexDirection: 'row', alignItems: 'center' },
  categoryLoadingText: { marginLeft: 8, color: '#0C3A2D' },
  notifScreen: { flex: 1, backgroundColor: 'rgba(0,0,0,0.15)', paddingTop: 60 },
  notifListBox: { margin: 10, borderRadius: 20, padding: 14 },
  notifTitle2: { fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  notifRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  notifAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 10 },
  notifMsg2: { fontWeight: '600' },
  notifTime2: { fontSize: 11, color: '#666' },

  clientCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  clientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F3F4F6',
  },
  clientHeaderInfo: { marginLeft: 10 },
  clientAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0C3A2D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientName: { fontWeight: '700', color: '#0C3A2D' },
  clientSub: { color: '#6B7280', fontSize: 12 },
  clientImage: { width: '100%', height: 220, backgroundColor: '#E5E7EB' },
  clientImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  clientBody: { padding: 14 },
  clientTitle: { fontSize: 16, fontWeight: '700', color: '#0C3A2D', marginBottom: 4 },
  clientDesc: { color: '#4B5563', lineHeight: 20, marginBottom: 10 },
  showMore: { color: '#0C3A2D', fontWeight: '700' },
  applyBtn: {
    marginTop: 6,
    backgroundColor: '#FBBF24',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applyBtnText: { color: '#0C3A2D', fontWeight: '800', fontSize: 15, letterSpacing: 0.5 },
});
