import React, { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import TaskerBottomNavBar from '../../components/TaskerBottomNavBar';
import supabase from '../../config/supabaseClient';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* =========================
   TYPES
========================= */
type WalletRow = {
  id: string;
  name: string;
  amount: number;
  baridi_id: string;
  baridi?: {
    name: string;
    number: string;
  };
};

export default function Wallet() {
  const router = useRouter();

  const [taskerId, setTaskerId] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletRow | null>(null);
  const [loading, setLoading] = useState(true);

  /* =========================
     GET TASKER ID FROM ASYNC STORAGE
  ========================= */
  const ensureTasker = useCallback(async () => {
    try {
      const cached = await AsyncStorage.getItem('taskerId');
      if (cached) {
        console.log('✅ taskerId from AsyncStorage:', cached);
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
    } catch (e) {
      console.error('❌ ensureTasker error:', e);
      return null;
    }
  }, [router]);

  /* =========================
     FETCH WALLET BY TASKER ID
  ========================= */
  const fetchWallet = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('wallet')
        .select(`
          id,
          name,
          amount,
          baridi_id,
          baridi:baridimob!wallet_baridi_fk (
            name,
            number
          )
        `)
        .eq('tasker_id', id)
        .maybeSingle();

      console.log('📥 WALLET DATA:', data);
      console.log('❌ WALLET ERROR:', error);

      if (error || !data) {
        setWallet(null);
        return;
      }

      setWallet({
        id: data.id,
        name: data.name,
        amount: Number(data.amount ?? 0),
        baridi_id: data.baridi_id,
        baridi: data.baridi
          ? {
              name: data.baridi.name,
              number: data.baridi.number,
            }
          : undefined,
      });
    } catch (err) {
      console.error('🔥 FETCH WALLET EXCEPTION:', err);
      setWallet(null);
    } finally {
      setLoading(false);
    }
  }, []);

  /* =========================
     INIT
  ========================= */
  useEffect(() => {
    const init = async () => {
      const id = await ensureTasker();
      if (id) {
        fetchWallet(id);
      } else {
        setLoading(false);
      }
    };
    init();
  }, [ensureTasker, fetchWallet]);

  /* =========================
     HELPERS
  ========================= */
  const maskedNumber = (val?: string) => {
    if (!val) return "**** ****";
    const clean = val.replace(/\s+/g, "");
    return `**** ${clean.slice(-4)}`;
  };

  const handleDelete = async () => {
    const tId = taskerId ?? (await ensureTasker());
    if (!tId || !wallet?.id) return;

    Alert.alert('Delete wallet', 'Are you sure you want to delete this wallet?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase
              .from('wallet')
              .delete()
              .eq('id', wallet.id)
              .eq('tasker_id', tId);

            if (error) {
              Alert.alert('Error', error.message || 'Could not delete wallet.');
              return;
            }

            setWallet(null);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Could not delete wallet.');
          }
        },
      },
    ]);
  };

  /* =========================
     UI
  ========================= */
  return (
    <View style={styles.screen}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/nav/nav2')}>
          <Ionicons name="chevron-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>Wallet</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* CARD */}
      <View style={styles.card}>
        <Ionicons name="wallet" size={38} color="#0C3A2D" />
        <Text style={styles.balanceLabel}>Current Balance</Text>

        {loading ? (
          <ActivityIndicator color="#0C3A2D" style={{ marginTop: 10 }} />
        ) : wallet ? (
          <>
            <Text style={styles.balance}>
              {wallet.amount.toFixed(2)} DA
            </Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Name</Text>
              <Text style={styles.infoValue}>{wallet.name}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Card</Text>
              <Text style={styles.infoValue}>
                {maskedNumber(wallet.baridi?.number)}
              </Text>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.balance}>0.00 DA</Text>
            <Text style={styles.subtitle}>
              No wallet yet. Add your card to start.
            </Text>
          </>
        )}
      </View>

      {/* ADD / EDIT */}
      <TouchableOpacity
        style={styles.addBtn}
        onPress={() => router.push('/tasker/walletForm')}
      >
        <Ionicons
          name={wallet ? 'create-outline' : 'add-circle-outline'}
          size={20}
          color="#fff"
        />
        <Text style={styles.addText}>
          {wallet ? 'Edit card' : 'Add card'}
        </Text>
      </TouchableOpacity>

      {wallet ? (
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={18} color="#fff" />
          <Text style={styles.deleteText}>Delete wallet</Text>
        </TouchableOpacity>
      ) : null}

      <TaskerBottomNavBar />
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
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0C3A2D',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  balanceLabel: {
    color: '#6B7280',
    marginTop: 8,
  },
  balance: {
    color: '#0C3A2D',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 6,
  },
  subtitle: {
    color: '#6B7280',
    marginTop: 10,
  },
  infoRow: {
    width: '100%',
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoLabel: {
    color: '#6B7280',
    fontWeight: '600',
  },
  infoValue: {
    color: '#0C3A2D',
    fontWeight: '700',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0C3A2D',
    marginTop: 20,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  addText: {
    color: '#fff',
    fontWeight: '700',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B91C1C',
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  deleteText: {
    color: '#fff',
    fontWeight: '700',
  },
});
