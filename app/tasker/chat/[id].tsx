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
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');

  const listRef = useRef<FlatList>(null);

  const ensureTasker = useCallback(async () => {
    const cached = await AsyncStorage.getItem('taskerId');
    if (cached) {
      setTaskerId(cached);
      return cached;
    }
    const { data } = await supabase.auth.getSession();
    const sessionId = data.session?.user?.id ?? null;
    if (sessionId) {
      await AsyncStorage.setItem('taskerId', sessionId);
      setTaskerId(sessionId);
      return sessionId;
    }
    router.replace('/tasker/taskLog');
    return null;
  }, [router]);

  const fetchMessages = useCallback(async () => {
    if (!id) return;
    setLoading(true);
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
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    ensureTasker().then(() => fetchMessages());
  }, [ensureTasker, fetchMessages]);

  const handleSend = async () => {
    const senderId = taskerId ?? (await ensureTasker());
    if (!senderId || !id) return;
    const text = input.trim();
    if (!text) return;
    setSending(true);
    try {
      const { error } = await supabase.from('messages').insert([
        {
          conversation_id: id,
          sender_type: 'tasker',
          sender_id: senderId,
          content: text,
        },
      ]);
      if (error) {
        console.log('Send message error', error);
        return;
      }
      setInput('');
      await fetchMessages();
    } catch (err) {
      console.log('Send message exception', err);
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item }: { item: MessageRow }) => {
    const isMine = item.sender_id === taskerId && item.sender_type === 'tasker';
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
