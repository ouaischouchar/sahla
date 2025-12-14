import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';

type ClientRow = {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
};

export default function ClientAccount() {
  const router = useRouter();

  const [clientId, setClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  /* =========================
     AUTH / ID
  ========================= */
  const ensureClient = useCallback(async (): Promise<string | null> => {
    try {
      const { data: sessionData, error } = await supabase.auth.getSession();
      if (error) console.log('client session error:', error);

      let sessionId = sessionData.session?.user?.id ?? null;
      if (!sessionId) {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) console.log('client refresh session error:', refreshError);
        sessionId = refreshed?.session?.user?.id ?? null;
      }

      if (sessionId) {
        await AsyncStorage.setItem('clientId', sessionId);
        setClientId(sessionId);
        return sessionId;
      }

      const cached = await AsyncStorage.getItem('clientId');
      if (cached) {
        setClientId(cached);
        return cached;
      }

      Alert.alert('Session expired', 'Please log in again.');
      router.replace('/client/clientLog');
      return null;
    } catch (err) {
      console.log('ensureClient error:', err);
      router.replace('/client/clientLog');
      return null;
    }
  }, [router]);

  /* =========================
     LOAD CLIENT
  ========================= */
  const loadClient = useCallback(
    async (id: string) => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('client')
          .select('id, fullName, email, phone')
          .eq('id', id)
          .maybeSingle();

        if (error || !data) {
          console.log('loadClient error:', error);
          Alert.alert('Error', 'Unable to load your account info.');
          router.back();
          return;
        }

        setFullName(data.fullName ?? '');
        setEmail(data.email ?? '');
        setPhone(data.phone ?? '');
      } catch (err) {
        console.log('loadClient exception:', err);
        Alert.alert('Error', 'Unable to load your account info.');
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const init = async () => {
      const id = await ensureClient();
      if (id) loadClient(id);
    };
    init();
  }, [ensureClient, loadClient]);

  /* =========================
     SAVE
  ========================= */
  const handleSave = async () => {
    const id = clientId ?? (await ensureClient());
    if (!id) return;

    if (!fullName.trim()) {
      Alert.alert('Missing info', 'Full name is required.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('client')
        .update({
          fullName,
          phone,
        })
        .eq('id', id);

      if (error) {
        console.log('update client error:', error);
        Alert.alert('Error', error.message || 'Could not update account.');
        return;
      }

      await AsyncStorage.multiSet([
        ['clientFullname', fullName],
        ['clientPhone', phone || ''],
        ['clientEmail', email || ''],
        ['clientId', id],
      ]);

      await loadClient(id); // refresh UI from DB
      Alert.alert('Saved', 'Your account has been updated.');
    } catch (err) {
      console.log('save client exception:', err);
      Alert.alert('Error', 'Could not update account.');
    } finally {
      setSaving(false);
    }
  };

  /* =========================
     UI
  ========================= */
  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={26} color="#0C3A2D" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Account</Text>
          <View style={{ width: 26 }} />
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#0C3A2D" />
            <Text style={styles.loadingText}>Loading your info...</Text>
          </View>
        ) : (
          <>
            <Text style={styles.label}>Full name</Text>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor="#9CA3AF"
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, { backgroundColor: '#F3F4F6', color: '#6B7280' }]}
              value={email}
              editable={false}
            />

            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              placeholder="Your phone"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveText}>Save changes</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 40 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
  label: { color: '#0C3A2D', fontWeight: '600', marginTop: 14 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    color: '#111827',
  },
  saveBtn: {
    backgroundColor: '#0C3A2D',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loadingText: { color: '#0C3A2D', fontWeight: '600' },
});
