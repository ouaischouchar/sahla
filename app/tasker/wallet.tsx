import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import TaskerBottomNavBar from '../../components/TaskerBottomNavBar';

export default function Wallet() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/nav/nav2')}>
          <Ionicons name="chevron-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>Wallet</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.card}>
        <Ionicons name="wallet" size={38} color="#0C3A2D" />
        <Text style={styles.balanceLabel}>Current Balance</Text>
        <Text style={styles.balance}>0.00 DA</Text>
        <Text style={styles.subtitle}>Wallet is coming soon.</Text>
      </View>

      <TaskerBottomNavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6', paddingHorizontal: 20, paddingTop: 50 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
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
  balanceLabel: { color: '#6B7280', marginTop: 8 },
  balance: { color: '#0C3A2D', fontSize: 24, fontWeight: 'bold', marginTop: 6 },
  subtitle: { color: '#6B7280', marginTop: 10 },
});
