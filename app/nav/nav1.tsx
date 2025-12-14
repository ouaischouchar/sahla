import { Feather, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SvgUri } from 'react-native-svg';
import supabase from '../../config/supabaseClient';

import ahmed from "../../assets/ahmed.jpg";
import ali from "../../assets/ali.jpg";
import l2 from "../../assets/logo2.png";
import p1 from "../../assets/paint1.jpeg";
import p2 from "../../assets/paint2.jpg";
import plumber from "../../assets/plumber.jpg";
import sara from "../../assets/sara.avif";
import BottomNavBar from '../../components/BottomNavBar';

const { width } = Dimensions.get('window');

type TaskerFeedPost = {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  taskerName: string;
  taskerAvatar: string | null;
  taskerId: string;
};

export default function Nav1() {
  const router = useRouter();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [username, setUsername] = useState(''); // fullName
  const [clientId, setClientId] = useState<string | null>(null);
  const [loadingName, setLoadingName] = useState(true);
  const [taskersRemote, setTaskersRemote] = useState([]);
  const [loadingTaskers, setLoadingTaskers] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [categories, setCategories] = useState<
    { id: string; name: string; logo: string | null; isSvg: boolean }[]
  >([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState('');
  const [taskerPosts, setTaskerPosts] = useState<TaskerFeedPost[]>([]);
  const [taskerPostsLoading, setTaskerPostsLoading] = useState(false);
  const [taskerPostsError, setTaskerPostsError] = useState('');
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({});
  const [creatingConversation, setCreatingConversation] = useState<string | null>(null);

  const fetchFullName = useCallback(async () => {
    setLoadingName(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.log('Error getting current user:', userError.message);
      }

      let userId = user?.id;
      if (!userId) {
        const storedId = await AsyncStorage.getItem('clientId');
        if (storedId) {
          userId = storedId;
          setClientId(storedId);
        } else {
          console.log('No user session found');
          setLoadingName(false);
          return;
        }
      }
      setClientId(userId);

      console.log('Fetching client fullName using id:', userId);

      const { data, error } = await supabase
        .from('client')
        .select('fullName')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.log('Error fetching fullName by id:', error.message);
        Alert.alert('Error', 'User not found in client table');
      } else if (data?.fullName) {
        console.log('Fetched fullName by id:', data.fullName);
        setUsername(data.fullName);
      } else {
        console.log('No fullName found for userId:', userId);
      }
    } catch (err) {
      console.log('Unexpected error fetching username:', err);
      Alert.alert('Error', 'Unexpected error fetching username');
    } finally {
      setLoadingName(false);
    }
  }, []);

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

  const ensureClient = useCallback(async (): Promise<string | null> => {
    try {
      if (clientId) return clientId;

      const cached = await AsyncStorage.getItem('clientId');
      if (cached) {
        setClientId(cached);
        return cached;
      }

      const { data } = await supabase.auth.getSession();
      const sessionId = data.session?.user?.id ?? null;
      if (sessionId) {
        await AsyncStorage.setItem('clientId', sessionId);
        setClientId(sessionId);
        return sessionId;
      }

      router.replace('/client/clientLog');
      return null;
    } catch (err) {
      console.log('ensureClient error:', err);
      router.replace('/client/clientLog');
      return null;
    }
  }, [clientId, router]);

  /* -------------------- TASKER POSTS HELPERS -------------------- */
  const resolveTaskerPostImage = (value: string | null) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    const withoutBase = trimmed
      .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/post\//i, '')
      .replace(/^post\//i, '')
      .replace(/^\/+/, '');
    const { data } = supabase.storage.from('post').getPublicUrl(withoutBase);
    return data?.publicUrl ?? trimmed;
  };

  const resolveTaskerAvatar = (value: string | null) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;

    const storageMatch = trimmed.match(
      /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/i
    );
    if (storageMatch) {
      const [, bucket, path] = storageMatch;
      const cleanedPath = path.replace(/^\/+/, '');
      const { data } = supabase.storage.from(bucket).getPublicUrl(cleanedPath);
      return data?.publicUrl ?? trimmed;
    }

    const cleaned = trimmed.replace(/^profile-pictures\//i, '').replace(/^\/+/, '');
    const { data } = supabase.storage.from('profile-pictures').getPublicUrl(cleaned);
    return data?.publicUrl ?? trimmed;
  };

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
      const mapped =
        data?.map((item, idx) => {
          const logoInfo = decorateLogo(item.logo);
          return {
            id: item.id || `${idx}`,
            name: item.category || 'Category',
            logo: logoInfo.resolved,
            isSvg: logoInfo.isSvg,
          };
        }) ?? [];
      setCategories(mapped);
    } catch (err) {
      setCategoriesError('Unable to load categories');
      setCategories([]);
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  /* -------------------- FETCH TASKER POSTS -------------------- */
  const fetchTaskerPosts = useCallback(async () => {
    setTaskerPostsLoading(true);
    setTaskerPostsError('');
    try {
      // 1. Fetch Posts
      const { data: postsData, error: postsError } = await supabase
        .from('taskerpost')
        .select('id, title, description, pictures, tasker_id')
        .order('id', { ascending: false });

      if (postsError) {
        console.log('tasker posts fetch error:', JSON.stringify(postsError));
        setTaskerPostsError('Unable to load tasker posts');
        setTaskerPosts([]);
        return;
      }

      const posts = postsData || [];

      // 2. Extract Tasker IDs
      const taskerIds = Array.from(new Set(posts.map((p) => p.tasker_id?.trim()).filter(Boolean)));
      console.log('Unique Tasker IDs found:', taskerIds);

      // 3. Fetch Tasker Details if we have IDs
      let taskersMap: Record<string, any> = {};
      if (taskerIds.length > 0) {
        // Try fetching from 'tasker'
        let { data: taskersData, error: taskersError } = await supabase
          .from('tasker')
          .select('id, name, profile_picture')
          .in('id', taskerIds);

        if (taskersError) {
          console.log('Error fetching from tasker:', JSON.stringify(taskersError));
        } else {
          console.log('Fetched from tasker:', taskersData?.length);
        }

        // Fallback to 'rtasker' if empty or error
        if (!taskersData || taskersData.length === 0) {
          console.log('Tasker table empty/inaccessible, trying rtasker...');
          const { data: rtaskerData, error: rtaskerError } = await supabase
            .from('rtasker')
            .select('id, name, profile_picture')
            .in('id', taskerIds);

          if (rtaskerError) {
            console.log('Error fetching from rtasker:', JSON.stringify(rtaskerError));
          } else {
            console.log('Fetched from rtasker:', rtaskerData?.length);
            taskersData = rtaskerData;
          }
        }

        if (taskersData) {
          taskersData.forEach((t) => {
            taskersMap[t.id] = t;
          });
        }
      } else {
        console.log('No tasker IDs found in posts.');
      }

      // 4. Map and Merge
      const mapped = posts.map((p) => {
        const tasker = taskersMap[p.tasker_id];
        return {
          id: p.id,
          title: p.title || 'Tasker post',
          description: p.description || '',
          imageUrl: resolveTaskerPostImage(p.pictures ?? null),
          taskerName: tasker?.name || 'Tasker',
          taskerAvatar: resolveTaskerAvatar(tasker?.profile_picture ?? null),
          taskerId: p.tasker_id,
        };
      });

      setTaskerPosts(mapped);
    } catch (err) {
      console.log('tasker posts fetch exception:', err);
      setTaskerPostsError('Unable to load tasker posts');
      setTaskerPosts([]);
    } finally {
      setTaskerPostsLoading(false);
    }
  }, []);

  const startConversation = useCallback(
    async (taskerId: string, taskerName: string) => {
      const cId = clientId ?? (await ensureClient());
      if (!cId) return;

      try {
        setCreatingConversation(taskerId);
        const { data: existing, error: existingError } = await supabase
          .from('conversations')
          .select('id')
          .eq('client_id', cId)
          .eq('tasker_id', taskerId)
          .maybeSingle();

        if (existingError) {
          console.log('Conversation lookup error:', existingError);
          Alert.alert('Error', 'Unable to start conversation. Please try again.');
          setCreatingConversation(null);
          return;
        }

        let conversationId = existing?.id;
        if (!conversationId) {
          const { data: inserted, error: insertError } = await supabase
            .from('conversations')
            .insert([{ client_id: cId, tasker_id: taskerId }])
            .select('id')
            .single();

          if (insertError) {
            console.log('Conversation insert error:', insertError);
            Alert.alert('Error', 'Unable to start conversation. Please try again.');
            setCreatingConversation(null);
            return;
          }

          conversationId = inserted?.id ?? null;
        }

        if (conversationId) {
          router.push({
            pathname: '/messengerie/[id]',
            params: { id: conversationId, title: taskerName },
          });
        } else {
          Alert.alert('Error', 'Unable to open conversation.');
        }
      } catch (err) {
        console.log('Conversation start exception:', err);
        Alert.alert('Error', 'Unable to start conversation. Please try again.');
      } finally {
        setCreatingConversation(null);
      }
    },
    [clientId, ensureClient, router]
  );

  const fetchTaskers = async () => {
    setLoadingTaskers(true);
    try {
      const [rtaskerRes, taskerRes] = await Promise.all([
        supabase
          .from('rtasker')
          .select('id, name, description, price, profile_picture, category')
          .limit(5),
        supabase
          .from('tasker')
          .select('id, name, description, profile_picture, category')
          .limit(5),
      ]);

      if (rtaskerRes.error) console.log('Error fetching rtasker list:', rtaskerRes.error.message);
      if (taskerRes.error) console.log('Error fetching tasker list:', taskerRes.error.message);

      const combined = [
        ...(rtaskerRes.data || []).map((item) => ({
          ...item,
          price: item.price ?? null,
          source: 'rtasker' as const,
        })),
        ...(taskerRes.data || []).map((item) => ({
          ...item,
          price: null,
          source: 'tasker' as const,
        })),
      ];

      setTaskersRemote(combined);
    } catch (err) {
      console.log('Unexpected error fetching taskers:', err);
    } finally {
      setLoadingTaskers(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchFullName(), fetchTaskers(), fetchCategories(5), fetchTaskerPosts()]);
    setRefreshing(false);
  };

  useEffect(() => {
    const ensureAuthenticated = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const storedId = await AsyncStorage.getItem('clientId');

        if (!sessionData.session && !storedId) {
          router.replace('/client/clientLog');
          return;
        }

        if (sessionData.session?.user?.id && !storedId) {
        await AsyncStorage.setItem('clientId', sessionData.session.user.id);
        setClientId(sessionData.session.user.id);
      }
      } catch (err) {
        console.log('Auth check failed:', err);
      }
    };

    ensureAuthenticated();

    fetchFullName();
    fetchTaskers();
    fetchCategories(5);
    fetchTaskerPosts();
  }, [fetchFullName, fetchCategories, fetchTaskerPosts]);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.log('Error signing out:', err);
    }

    try {
      await AsyncStorage.multiRemove(['clientId', 'clientEmail', 'clientFullname']);
    } catch (err) {
      console.log('Error clearing client cache:', err);
    }

    setShowMenu(false);
    router.replace('/client/clientLog');
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0C3A2D" />
        }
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
              <Text style={styles.viewAll} onPress={() => router.push("/nav/taskers")}>View all</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {taskersRemote.length === 0 ? (
              <View style={[styles.card, { justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={styles.cardDesc}>
                  {loadingTaskers ? 'Loading taskers...' : 'No taskers found'}
                </Text>
              </View>
            ) : (
              taskersRemote.map((t, i) => {
                const imgSource = t.profile_picture ? { uri: t.profile_picture } : plumber; // fallback image
                return (
                  <View key={t.id || i} style={styles.card}>
                    <Image source={imgSource} style={styles.taskerImage} />
                    <Text style={styles.cardName}>{t.name || 'Unnamed'}</Text>
                    <Text style={styles.cardDesc}>{t.description || 'No description'}</Text>
                    <Text style={styles.cardPrice}>
                      PRICE: {t.price ? `${t.price} USD/HOUR` : 'N/A'}
                    </Text>

                    <TouchableOpacity
                      style={styles.viewMoreBtn}
                      onPress={() => {
                        if (t.id) router.push({ pathname: "/nav/tasker/[id]", params: { id: t.id } });
                      }}
                    >
                      <Text style={styles.viewMoreText}>VIEW MORE</Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>

        {/* CATEGORIES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <TouchableOpacity onPress={() => router.push('/nav/categories')}>
              <Text style={styles.viewAll}>View all</Text>
            </TouchableOpacity>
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
                <TouchableOpacity
                  key={c.id}
                  style={styles.category}
                  onPress={() => router.push({ pathname: '/nav/taskers', params: { category: c.name } })}
                >
                  {c.logo ? (
                    c.isSvg ? (
                      <SvgUri uri={c.logo} width={36} height={36} />
                    ) : (
                      <Image source={{ uri: c.logo }} style={styles.categoryLogo} />
                    )
                  ) : (
                    <Ionicons name="grid-outline" size={28} color="#fff" />
                  )}
                  <Text style={styles.categoryText}>{c.name}</Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>

        {/* TASKER POSTS (FEED) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tasker posts</Text>
          {taskerPostsLoading ? (
            <View style={styles.feedLoading}>
              <ActivityIndicator color="#0C3A2D" />
              <Text style={styles.categoryLoadingText}>Loading...</Text>
            </View>
          ) : taskerPostsError ? (
            <Text style={styles.categoryLoadingText}>{taskerPostsError}</Text>
          ) : taskerPosts.length === 0 ? (
            <Text style={styles.categoryLoadingText}>No tasker posts yet.</Text>
          ) : (
            taskerPosts.map((post) => {
              const expanded = expandedPosts[post.id];
              const desc = post.description || '';
              const shouldTrim = desc.length > 140;
              const displayDesc = shouldTrim && !expanded ? `${desc.slice(0, 140)}...` : desc;

              return (
                <View key={post.id} style={styles.postCard}>
                  <View style={styles.postHeader}>
                    <View style={styles.postAvatar}>
                      {post.taskerAvatar ? (
                        <Image source={{ uri: post.taskerAvatar }} style={styles.postAvatarImg} />
                      ) : (
                        <Ionicons name="person-circle-outline" size={36} color="#0C3A2D" />
                      )}
                    </View>
                    <View>
                      <Text style={styles.postName}>{post.taskerName}</Text>
                      <Text style={styles.postSub}>Tasker</Text>
                    </View>
                  </View>

                  {post.imageUrl ? (
                    <Image source={{ uri: post.imageUrl }} style={styles.postImage} />
                  ) : null}

                  <Text style={styles.postTitle}>{post.title}</Text>
                  <Text style={styles.postDesc}>{displayDesc}</Text>
                  {shouldTrim ? (
                    <Text
                      style={styles.seeMore}
                      onPress={() =>
                        setExpandedPosts((prev) => ({
                          ...prev,
                          [post.id]: !expanded,
                        }))
                      }
                    >
                      {expanded ? 'See less' : 'See more'}
                    </Text>
                  ) : null}

                  <TouchableOpacity
                    style={styles.hireBtn}
                    disabled={!post.taskerId || creatingConversation === post.taskerId}
                    onPress={() => {
                      if (!post.taskerId) {
                        Alert.alert('Error', 'Tasker ID not found');
                        return;
                      }
                      startConversation(post.taskerId, post.taskerName);
                    }}
                  >
                    {creatingConversation === post.taskerId ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.hireText}>HIRE NOW</Text>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })
          )}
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

      {/* Side Menu */}
      <Modal visible={showMenu} transparent animationType="fade">
        <TouchableOpacity
          style={styles.drawerOverlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={styles.drawer}>
            <View style={styles.drawerHeader}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>
                  {(username || 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View>
                <Text style={styles.drawerName}>{username || 'Client'}</Text>
                <Text style={styles.drawerEmail}>Signed in</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.drawerItem}
              onPress={() => {
                setShowMenu(false);
                router.push('/client/account');
              }}
            >
              <Ionicons name="person-circle-outline" size={22} color="#0C3A2D" />
              <Text style={styles.drawerItemText}>Account</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.drawerItem} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={22} color="#0C3A2D" />
              <Text style={styles.drawerItemText}>Log out</Text>
            </TouchableOpacity>
          </View>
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
  drawerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', flexDirection: 'row' },
  drawer: { width: '70%', backgroundColor: '#fff', paddingTop: 60, paddingHorizontal: 18, paddingBottom: 30, borderTopRightRadius: 18, borderBottomRightRadius: 18 },
  drawerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 12 },
  avatarCircle: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#0C3A2D', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  drawerName: { color: '#0C3A2D', fontSize: 16, fontWeight: 'bold' },
  drawerEmail: { color: '#666', fontSize: 12 },
  drawerItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 10 },
  drawerItemText: { fontSize: 15, color: '#0C3A2D' },
  // Missing Styles Validation
  postCard: { backgroundColor: '#fff', borderRadius: 15, marginBottom: 20, marginTop: 15, overflow: 'hidden', position: 'relative' },
  postAvatarImg: { width: 40, height: 40, borderRadius: 20, marginRight: 10 },
  postSub: { color: '#666', fontSize: 12 },
  postTitle: { fontWeight: 'bold', fontSize: 14, color: '#0C3A2D', paddingHorizontal: 10, marginTop: 6, marginBottom: 4 },
  feedLoading: { padding: 20, alignItems: 'center', justifyContent: 'center' },
  categoryLoadingBox: { flexDirection: 'row', alignItems: 'center', padding: 10 },
  categoryLoadingText: { color: '#444', marginLeft: 8, fontSize: 12 },
});
