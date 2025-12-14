import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';
import BottomNavBar from '../../components/BottomNavBar';

type ConversationItem = {
  id: string;
  taskerName: string;
  lastMessage: string;
  lastAt: string;
};

const formatTime = (iso?: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
};

export default function ClientMessages() {
  const router = useRouter();
  const [clientId, setClientId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const ensureClient = useCallback(async () => {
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
  }, [router]);

  const fetchConversations = useCallback(
    async (id: string) => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('conversations')
          .select(
            `
              id,
              tasker:tasker (name, email),
              messages:messages(order=created_at.desc, limit=1) (
                content,
                created_at
              )
            `
          )
          .eq('client_id', id);

        if (error) {
          console.log('Conversations fetch error (client)', error);
          setConversations([]);
          return;
        }

        const mapped: ConversationItem[] =
          data?.map((c: any) => {
            const lastMsg = c.messages?.[0];
            const taskerName = c.tasker?.name || c.tasker?.email || 'Tasker';
            return {
              id: c.id,
              taskerName,
              lastMessage: lastMsg?.content || 'New conversation',
              lastAt: lastMsg?.created_at || c.created_at,
            };
          }) ?? [];

        setConversations(mapped);
      } catch (err) {
        console.log('Conversations fetch exception (client)', err);
        setConversations([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const init = async () => {
      const id = await ensureClient();
      if (id) fetchConversations(id);
    };
    init();
  }, [ensureClient, fetchConversations]);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/nav/nav1')}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>Messages</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#0C3A2D" />
          <Text style={styles.loadingText}>Loading conversations...</Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 120 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() =>
                router.push({ pathname: '/messengerie/[id]', params: { id: item.id, title: item.taskerName } })
              }
            >
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarLetter}>{item.taskerName.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.rowTop}>
                  <Text style={styles.name}>{item.taskerName}</Text>
                  <Text style={styles.time}>{formatTime(item.lastAt)}</Text>
                </View>
                <Text style={styles.last} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={32} color="#9CA3AF" />
              <Text style={styles.emptyText}>No conversations yet.</Text>
            </View>
          }
        />
      )}

      <BottomNavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6', paddingHorizontal: 16, paddingTop: 50 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0C3A2D',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarLetter: { color: '#fff', fontWeight: '700', fontSize: 16 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { fontSize: 15, fontWeight: '600', color: '#0C3A2D' },
  time: { color: '#6B7280', fontSize: 12 },
  last: { color: '#4B5563', marginTop: 4 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  loadingText: { color: '#0C3A2D', fontWeight: '600' },
  empty: { alignItems: 'center', marginTop: 40, gap: 6 },
  emptyText: { color: '#6B7280' },
});
