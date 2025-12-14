import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../../config/supabaseClient';
import { useFocusEffect } from '@react-navigation/native';
import { sendPushNotification } from '../../../utils/pushNotifications';

type MessageRow = {
  id: string;
  content: string | null;
  sender_id: string;
  sender_type: string;
  created_at: string;
};

export default function TaskerChat() {
  const router = useRouter();
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const [taskerId, setTaskerId] = useState<string | null>(null);
  const taskerIdRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [conversationClientId, setConversationClientId] = useState<string | null>(null);

  const listRef = useRef<FlatList>(null);
  const realtimeChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const notificationsModuleRef = useRef<any>(null);

  const ensureTasker = useCallback(async () => {
    if (taskerIdRef.current) return taskerIdRef.current;

    const cached = await AsyncStorage.getItem('taskerId');
    if (cached) {
      taskerIdRef.current = cached;
      setTaskerId(cached);
      return cached;
    }

    const { data } = await supabase.auth.getSession();
    const sessionId = data.session?.user?.id ?? null;
    if (sessionId) {
      await AsyncStorage.setItem('taskerId', sessionId);
      taskerIdRef.current = sessionId;
      setTaskerId(sessionId);
      return sessionId;
    }

    router.replace('/tasker/taskLog');
    return null;
  }, [router]);

  const fetchMessages = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('id, content, sender_id, sender_type, created_at')
        .eq('conversation_id', id)
        .order('created_at', { ascending: true });

      if (error) {
        console.log('Fetch messages error', error);
        setMessages([]);
        return;
      }
      setMessages(data || []);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 200);
    } catch (err) {
      console.log('Fetch messages exception', err);
      setMessages([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    ensureTasker().then(() => fetchMessages());
  }, [ensureTasker, fetchMessages]);

  useEffect(() => {
    if (!id) return;
    const loadConversation = async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select('client_id')
        .eq('id', id)
        .maybeSingle();
      if (error) {
        console.log('conversation meta fetch error (tasker):', error);
        return;
      }
      setConversationClientId(data?.client_id ?? null);
    };
    loadConversation();
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = async () => {
        const ok = await ensureTasker();
        if (ok && active) fetchMessages(true);
      };
      refresh();
      return () => {
        active = false;
      };
    }, [ensureTasker, fetchMessages])
  );

  useEffect(() => {
    let mounted = true;
    const initNotifications = async () => {
      if (Platform.OS === 'web') {
        setNotificationsEnabled(false);
        return;
      }
      try {
        const mod = await import('expo-notifications');
        if (!mounted) return;
        notificationsModuleRef.current = mod;
        const { status } = await mod.requestPermissionsAsync();
        if (!mounted) return;
        setNotificationsEnabled(status === 'granted');
      } catch (err) {
        console.log('Notification module load error (tasker):', err);
        if (mounted) setNotificationsEnabled(false);
      }
    };
    initNotifications();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`conversation-${id}-tasker`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (payload) => {
          const newMessage = payload.new as MessageRow;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);

          const currentId = taskerIdRef.current || taskerId;
          if (
            notificationsEnabled &&
            newMessage.sender_type === 'client' &&
            newMessage.sender_id !== currentId
          ) {
            notificationsModuleRef.current?.scheduleNotificationAsync({
              content: {
                title: String(title || 'New message'),
                body: newMessage.content || 'You have a new message',
              },
              trigger: null,
            });
          }
        }
      )
      .subscribe();

    realtimeChannel.current = channel;
    return () => {
      if (channel) supabase.removeChannel(channel);
      realtimeChannel.current = null;
    };
  }, [id, taskerId, notificationsEnabled, title]);

  const handleSend = async () => {
    const senderId = taskerId ?? (await ensureTasker());
    if (!senderId || !id) return;
    const text = input.trim();
    if (!text) return;
    setSending(true);
    try {
      const { data: inserted, error } = await supabase
        .from('messages')
        .insert([
          {
            conversation_id: id,
            sender_type: 'tasker',
            sender_id: senderId,
            content: text,
          },
        ])
        .select('id, content, sender_id, sender_type, created_at')
        .single();
      if (error || !inserted) {
        console.log('Send message error', error);
        return;
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === inserted.id)) return prev;
        return [...prev, inserted];
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
      setInput('');
      if (conversationClientId) {
        sendPushNotification('client', conversationClientId, title || 'New message', text);
      }
    } catch (err) {
      console.log('Send message exception', err);
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item }: { item: MessageRow }) => {
    const currentId = taskerIdRef.current || taskerId;
    const isMine = item.sender_id === currentId && item.sender_type === 'tasker';
    return (
      <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
        <Text style={isMine ? styles.bubbleTextMine : styles.bubbleText}>{item.content}</Text>
        <Text style={styles.bubbleTime}>
          {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={80}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>{title || 'Chat'}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#0C3A2D" />
          <Text style={styles.loadingText}>Loading messages...</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        />
      )}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type a message"
          value={input}
          onChangeText={setInput}
        />
        <TouchableOpacity
          style={styles.sendBtn}
          onPress={handleSend}
          disabled={sending || !input.trim()}
        >
          {sending ? <ActivityIndicator color="#fff" /> : <Ionicons name="send" size={18} color="#fff" />}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#0C3A2D' },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  loadingText: { color: '#0C3A2D', fontWeight: '600' },
  bubble: {
    maxWidth: '80%',
    padding: 10,
    borderRadius: 12,
    marginBottom: 10,
  },
  bubbleMine: {
    backgroundColor: '#0C3A2D',
    alignSelf: 'flex-end',
  },
  bubbleTheirs: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
  },
  bubbleText: { color: '#0C3A2D' },
  bubbleTextMine: { color: '#fff' },
  bubbleTime: { color: '#6B7280', fontSize: 10, marginTop: 4 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: '#E5E7EB',
  },
  input: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginRight: 10,
  },
  sendBtn: {
    backgroundColor: '#0C3A2D',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
