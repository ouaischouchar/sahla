import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import plumber from "../../assets/plumber.jpg";
import supabase from '../../config/supabaseClient';

type TaskerItem = {
  id: string;
  rawId: string;
  source: 'tasker' | 'rtasker';
  name: string | null;
  description: string | null;
  price: number | null;
  profile_picture: string | null;
  category: string | null;
};

export default function AllTaskers() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const categoryFilter = params.category as string | undefined;

  const [taskers, setTaskers] = useState<TaskerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const normalizedCategory = categoryFilter?.trim();
      const applyCategoryFilter = (query: any) => {
        if (!normalizedCategory) return query;
        const filterValue = `%${normalizedCategory}%`;
        return query.ilike('category', filterValue);
      };

      const [rtaskerRes, taskerRes] = await Promise.all([
        applyCategoryFilter(
          supabase.from('rtasker').select('id, name, description, price, profile_picture, category')
        ),
        applyCategoryFilter(
          supabase.from('tasker').select('id, name, description, profile_picture, category')
        ),
      ]);

      const taskerErrors = [rtaskerRes.error, taskerRes.error].filter(Boolean);
      taskerErrors.forEach((err) => console.log('Error fetching tasker source:', err?.message));

      const combined: TaskerItem[] = [
        ...(rtaskerRes.data || []).map((item) => ({
          id: `rtasker:${item.id}`,
          rawId: item.id,
          source: 'rtasker' as const,
          name: item.name,
          description: item.description,
          price: item.price ?? null,
          profile_picture: item.profile_picture,
          category: item.category ?? null,
        })),
        ...(taskerRes.data || []).map((item) => ({
          id: `tasker:${item.id}`,
          rawId: item.id,
          source: 'tasker' as const,
          name: item.name,
          description: item.description,
          price: null,
          profile_picture: item.profile_picture,
          category: item.category ?? null,
        })),
      ];

      setTaskers(combined);
    } catch (err) {
      console.log('Unexpected error fetching taskers:', err);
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
  }, [categoryFilter]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };

  const renderItem = ({ item }: { item: TaskerItem }) => {
    const imgSource = item.profile_picture ? { uri: item.profile_picture } : plumber;
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => router.push({ pathname: '/nav/tasker/[id]', params: { id: item.rawId } })}
      >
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
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>
          {categoryFilter ? `${categoryFilter} Taskers` : 'All Taskers'}
        </Text>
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
