import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import TaskerBottomNavBar from '../../components/TaskerBottomNavBar';
import supabase from '../../config/supabaseClient';
import AsyncStorage from '@react-native-async-storage/async-storage';

type TaskerPost = {
  id: string;
  title: string;
  description: string;
  pictures: string | null;
  tasker_id: string;
  imageUrl?: string | null;
};

export default function TaskerPosts() {
  const router = useRouter();

  const [taskerId, setTaskerId] = useState<string | null>(null);
  const [posts, setPosts] = useState<TaskerPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasSession, setHasSession] = useState(true);

  /* -------------------------------------------------- */
  /* Resolve Supabase Storage / URL image                */
  /* -------------------------------------------------- */
  const resolvePicture = (value: string | null) => {
    if (!value) return null;

    if (/^https?:\/\//i.test(value)) return value;

    const cleaned = value
      .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/post\//i, '')
      .replace(/^post\//i, '')
      .replace(/^\/+/, '');

    const { data } = supabase.storage.from('post').getPublicUrl(cleaned);
    return data?.publicUrl ?? null;
  };

  /* -------------------------------------------------- */
  /* ✅ FIXED: auth session is the source of truth       */
  /* -------------------------------------------------- */
  const ensureTasker = useCallback(async (): Promise<string | null> => {
    try {
      const cachedId = await AsyncStorage.getItem('taskerId');

      if (cachedId) {
        setHasSession(true);
        setTaskerId(cachedId);
        console.log('USING TASKER ID (cached):', cachedId);
        return cachedId;
      }

      const { data: sessionData, error } = await supabase.auth.getSession();

      if (error) {
        console.log('Session error:', error);
        setHasSession(false);
        return null;
      }

      const sessionId = sessionData.session?.user?.id;

      if (!sessionId) {
        setHasSession(false);
        router.replace('/tasker/taskLog');
        return null;
      }

      setHasSession(true);
      setTaskerId(sessionId);

      // cache only (never read first)
      await AsyncStorage.setItem('taskerId', sessionId);

      console.log('USING TASKER ID:', sessionId);
      return sessionId;
    } catch (err) {
      console.log('ensureTasker error:', err);
      setHasSession(false);
      return null;
    }
  }, [router]);

  /* -------------------------------------------------- */
  /* Fetch posts by tasker_id                            */
  /* -------------------------------------------------- */
  const fetchPosts = useCallback(async (id: string) => {
    setLoading(true);

    try {
      console.log('FETCHING POSTS FOR:', id);

      const { data, error } = await supabase
        .from('taskerpost')
        .select('id, title, description, pictures, tasker_id')
        .eq('tasker_id', id)
        .order('id', { ascending: false });

      if (error) {
        console.log('Fetch posts error:', error.message);
        setPosts([]);
        return;
      }

      console.log('POSTS RESULT:', data);

      const mapped =
        data?.map((item) => ({
          ...item,
          imageUrl: resolvePicture(item.pictures),
        })) ?? [];

      setPosts(mapped);
    } catch (err) {
      console.log('fetchPosts unexpected error:', err);
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  /* -------------------------------------------------- */
  /* Initial load                                       */
  /* -------------------------------------------------- */
  useEffect(() => {
    const init = async () => {
      const id = await ensureTasker();
      if (id) await fetchPosts(id);
    };
    init();
  }, [ensureTasker, fetchPosts]);

  /* -------------------------------------------------- */
  /* Refetch when screen regains focus                  */
  /* -------------------------------------------------- */
  useFocusEffect(
    useCallback(() => {
      const run = async () => {
        const id = await ensureTasker();
        if (id) await fetchPosts(id);
      };
      run();
    }, [ensureTasker, fetchPosts])
  );

  /* -------------------------------------------------- */
  /* Pull to refresh                                    */
  /* -------------------------------------------------- */
  const onRefresh = async () => {
    setRefreshing(true);
    if (taskerId) {
      await fetchPosts(taskerId);
    } else {
      setRefreshing(false);
    }
  };

  /* -------------------------------------------------- */
  /* Delete post                                        */
  /* -------------------------------------------------- */
  const handleDelete = (postId: string) => {
    if (!taskerId) return;

    Alert.alert('Delete post', 'Are you sure you want to delete this post?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase
              .from('taskerpost')
              .delete()
              .eq('id', postId)
              .eq('tasker_id', taskerId);

            if (error) {
              Alert.alert('Error', 'Failed to delete post.');
              return;
            }

            setPosts((prev) => prev.filter((p) => p.id !== postId));
          } catch {
            Alert.alert('Error', 'Failed to delete post.');
          }
        },
      },
    ]);
  };

  /* -------------------------------------------------- */
  /* Render post card                                   */
  /* -------------------------------------------------- */
  const renderPost = (post: TaskerPost) => (
    <View key={post.id} style={styles.card}>
      {post.imageUrl ? (
        <Image source={{ uri: post.imageUrl }} style={styles.cover} />
      ) : (
        <View style={[styles.cover, styles.coverPlaceholder]}>
          <Ionicons name="image-outline" size={32} color="#9CA3AF" />
        </View>
      )}

      <View style={styles.cardBody}>
        <Text style={styles.title}>{post.title || 'Untitled post'}</Text>
        <Text style={styles.desc}>
          {post.description || 'No description provided.'}
        </Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() =>
              router.push({
                pathname: '/tasker/managePost',
                params: { id: post.id },
              })
            }
          >
            <Text style={styles.primaryText}>Edit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryBtn, styles.secondaryBtn]}
            onPress={() => handleDelete(post.id)}
          >
            <Text style={[styles.primaryText, { color: '#B91C1C' }]}>
              Delete
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  /* -------------------------------------------------- */
  /* UI                                                 */
  /* -------------------------------------------------- */
  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#0C3A2D"
            colors={['#0C3A2D']}
          />
        }
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace('/nav/nav2')}>
            <Ionicons name="arrow-back" size={26} color="#0C3A2D" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>My Posts</Text>

          <TouchableOpacity onPress={() => router.push('/tasker/wallet')}>
            <Ionicons name="wallet-outline" size={24} color="#0C3A2D" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#0C3A2D" />
            <Text style={styles.loadingText}>Loading posts...</Text>
          </View>
        ) : !hasSession ? (
          <View style={styles.emptyState}>
            <Ionicons name="alert-circle-outline" size={36} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>Session expired</Text>
            <Text style={styles.emptySubtitle}>
              Please log in again to manage your posts.
            </Text>
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-outline" size={36} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No posts yet</Text>
            <Text style={styles.emptySubtitle}>
              Create your first post to get started.
            </Text>
          </View>
        ) : (
          posts.map(renderPost)
        )}

        <TouchableOpacity
          style={styles.newPostBtn}
          onPress={() => router.push('/tasker/managePost')}
        >
          <Ionicons name="add-circle" size={22} color="#0C3A2D" />
          <Text style={styles.newPostText}>Create a new post</Text>
        </TouchableOpacity>
      </ScrollView>

      <TaskerBottomNavBar />
    </View>
  );
}

/* -------------------------------------------------- */
/* Styles                                              */
/* -------------------------------------------------- */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 40 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0C3A2D',
  },

  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  loadingText: { color: '#0C3A2D', fontWeight: '600' },

  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 6,
  },
  emptyTitle: {
    fontWeight: '700',
    color: '#0C3A2D',
    fontSize: 16,
  },
  emptySubtitle: { color: '#6B7280' },

  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginBottom: 16,
    overflow: 'hidden',
    elevation: 3,
  },
  cover: { width: '100%', height: 150 },
  coverPlaceholder: {
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cardBody: { padding: 12 },
  title: { fontSize: 16, fontWeight: 'bold', color: '#0C3A2D' },
  desc: { color: '#4B5563', marginTop: 6, marginBottom: 10 },

  actions: { flexDirection: 'row', gap: 10 },

  primaryBtn: {
    flex: 1,
    backgroundColor: '#0C3A2D',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryBtn: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  primaryText: { color: '#fff', fontWeight: '600' },

  newPostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 12,
  },
  newPostText: {
    color: '#0C3A2D',
    fontWeight: '600',
    fontSize: 15,
  },
});
