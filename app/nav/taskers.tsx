import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import supabase from '../../config/supabaseClient';
import plumber from "../../assets/plumber.jpg";

type Tasker = {
  id: string;
  name: string | null;
  description: string | null;
  price: number | null;
  profile_picture: string | null;
};

export default function AllTaskers() {
  const router = useRouter();
  const [taskers, setTaskers] = useState<Tasker[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('rtasker')
        .select('id, name, description, price, profile_picture');

      if (error) {
        console.log('Error fetching all taskers:', error.message);
      } else if (data) {
        setTaskers(data);
      }
    } catch (err) {
      console.log('Unexpected error fetching all taskers:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const ensureAuthenticated = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const storedId = await AsyncStorage.getItem('clientId');

        if (!sessionData.session && !storedId) {
          router.replace('/client/clientLog');
          return false;
        }

        if (sessionData.session?.user?.id && !storedId) {
          await AsyncStorage.setItem('clientId', sessionData.session.user.id);
        }
        return true;
      } catch (err) {
        console.log('Auth check failed:', err);
        return false;
      }
    };

    const boot = async () => {
      const ok = await ensureAuthenticated();
      if (ok) fetchAll();
      else setLoading(false);
    };

    boot();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };

  const renderItem = ({ item }: { item: Tasker }) => {
    const imgSource = item.profile_picture ? { uri: item.profile_picture } : plumber;
    return (
      <View style={styles.card}>
        <Image source={imgSource} style={styles.image} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{item.name || 'Unnamed'}</Text>
          <Text style={styles.desc} numberOfLines={2}>
            {item.description || 'No description'}
          </Text>
          <Text style={styles.price}>
            {item.price ? `${item.price} USD/HOUR` : 'Price N/A'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#0C3A2D" />
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>All Taskers</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#0C3A2D" />
          <Text style={{ marginTop: 8, color: '#0C3A2D' }}>Loading taskers...</Text>
        </View>
      ) : (
        <FlatList
          data={taskers}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          contentContainerStyle={{ paddingBottom: 20 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0C3A2D" />
          }
          ListEmptyComponent={
            <View style={styles.loader}>
              <Text style={{ color: '#0C3A2D' }}>No taskers found</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6', paddingTop: 50, paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: { fontSize: 20, fontWeight: 'bold', color: '#0C3A2D' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  image: { width: 56, height: 56, borderRadius: 12, marginRight: 12, backgroundColor: '#ccc' },
  name: { fontSize: 16, fontWeight: 'bold', color: '#0C3A2D' },
  desc: { fontSize: 13, color: '#444', marginTop: 2 },
  price: { marginTop: 6, fontWeight: 'bold', color: '#0C3A2D' },
});
