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

export default function WalletForm() {
  const router = useRouter();

  const [taskerId, setTaskerId] = useState<string | null>(null);
  const [walletId, setWalletId] = useState<string | null>(null);

  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [secret, setSecret] = useState('');

  const [loading, setLoading] = useState(false);
  const [prefillLoading, setPrefillLoading] = useState(true);

  /* =========================
     ENSURE TASKER AUTH
  ========================= */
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

  /* =========================
     LOAD EXISTING WALLET
  ========================= */
  const loadExisting = useCallback(async (id: string) => {
    setPrefillLoading(true);
    try {
      const { data, error } = await supabase
        .from('wallet')
        .select(`
          id,
          name,
          amount,
          baridi_id,
          baridi:baridimob!wallet_baridi_fk (
            id,
            name,
            number,
            amount
          )
        `)
        .eq('tasker_id', id)
        .maybeSingle();

      console.log('📥 LOAD WALLET → data:', data);
      console.log('❌ LOAD WALLET → error:', error);

      if (!data) return;

      setWalletId(data.id);

      if (data.baridi) {
        setCardName(data.baridi.name ?? '');
        setCardNumber(data.baridi.number ?? '');
        setSecret('');
      }
    } catch (e) {
      console.error('🔥 LOAD WALLET EXCEPTION:', e);
    } finally {
      setPrefillLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const id = await ensureTasker();
      if (id) loadExisting(id);
    };
    init();
  }, [ensureTasker, loadExisting]);

  /* =========================
     SAVE WALLET (DEBUG)
  ========================= */
  const save = async () => {
    const tId = taskerId ?? (await ensureTasker());
    if (!tId) return;

    const normalizedNumber = cardNumber.replace(/\s+/g, '');
    const trimmedSecret = secret.trim();

    console.log('🔎 INPUT → number:', normalizedNumber);
    console.log('🔎 INPUT → secret length:', trimmedSecret.length);

    if (normalizedNumber.length !== 8) {
      Alert.alert('Invalid number', 'Card number must be exactly 8 digits.');
      return;
    }

    if (!trimmedSecret) {
      Alert.alert('Missing secret', 'Please enter the secret number.');
      return;
    }

    setLoading(true);
    try {
      console.log('📡 QUERY baridimob');

      const { data: card, error } = await supabase
        .from('baridimob')
        .select('id, name, amount')
        .eq('number', normalizedNumber)
        .eq('secretnb', trimmedSecret)
        .maybeSingle();

      console.log('📥 BARIDIMOB DATA →', card);
      console.log('❌ BARIDIMOB ERROR →', error);

      if (error) {
        console.error('❌ SUPABASE ERROR:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });

        Alert.alert('Error', 'Database error. Check console logs.');
        return;
      }

      if (!card) {
        Alert.alert('Not found', 'No card matches this number and secret.');
        return;
      }

      console.log('✅ CARD FOUND:', card);

      if (walletId) {
        const { error: updateError } = await supabase
          .from('wallet')
          .update({
            name: card.name,
            amount: Number(card.amount ?? 0),
            baridi_id: card.id,
          })
          .eq('id', walletId)
          .eq('tasker_id', tId);

        console.log('✏️ UPDATE WALLET ERROR:', updateError);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('wallet')
          .insert([
            {
              tasker_id: tId,
              baridi_id: card.id,
              name: card.name,
              amount: Number(card.amount ?? 0),
            },
          ]);

        console.log('➕ INSERT WALLET ERROR:', insertError);
        if (insertError) throw insertError;
      }

      Alert.alert('Saved', 'Wallet saved successfully.', [
        { text: 'OK', onPress: () => router.replace('/tasker/wallet') },
      ]);
    } catch (err: any) {
      console.error('🔥 UNEXPECTED ERROR:', err);
      Alert.alert('Error', err?.message ?? 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  /* =========================
     UI
  ========================= */
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>Add / Edit Card</Text>
        <View style={{ width: 24 }} />
      </View>

      {prefillLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#0C3A2D" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
          <Text style={styles.label}>Card name</Text>
          <TextInput
            style={styles.input}
            value={cardName}
            onChangeText={setCardName}
          />

          <Text style={styles.label}>Card number (8 digits)</Text>
          <TextInput
            style={styles.input}
            value={cardNumber}
            onChangeText={setCardNumber}
            keyboardType="number-pad"
            maxLength={8}
          />

          <Text style={styles.label}>Secret number</Text>
          <TextInput
            style={styles.input}
            value={secret}
            onChangeText={setSecret}
            secureTextEntry
          />

          <TouchableOpacity style={styles.saveBtn} onPress={save} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save</Text>}
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

/* =========================
   STYLES
========================= */
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#E6E6E6',
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0C3A2D',
  },
  label: {
    color: '#0C3A2D',
    fontWeight: '600',
    marginTop: 12,
  },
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
    marginTop: 22,
  },
  saveText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    color: '#0C3A2D',
    fontWeight: '600',
  },
});
