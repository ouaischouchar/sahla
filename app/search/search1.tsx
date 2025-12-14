import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';
import * as Location from 'expo-location';

type SearchItem = {
  id: string;
  type: 'tasker-post' | 'tasker' | 'client-post';
  title: string;
  description?: string | null;
  city?: string | null;
  category?: string | null;
  taskerId?: string | null;
  clientId?: string | null;
};

export default function SearchScreen() {
  const { mode = 'client' } = useLocalSearchParams<{ mode?: string }>();
  const isTaskerMode = mode === 'tasker';
  const router = useRouter();

  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [groupByLocation, setGroupByLocation] = useState(false);
  const [filterVisible, setFilterVisible] = useState(false);
  const [requestingLocation, setRequestingLocation] = useState(false);
  const [taskerId, setTaskerId] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const ensureTasker = useCallback(async (): Promise<string | null> => {
    if (taskerId) return taskerId;
    try {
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
    } catch (err) {
      console.log('ensureTasker error:', err);
      router.replace('/tasker/taskLog');
      return null;
    }
  }, [router, taskerId]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (isTaskerMode) {
        const { data, error } = await supabase
          .from('clientpost')
          .select('id, title, description, city, client_id, category');

        if (error) throw error;

        const mapped: SearchItem[] =
          data?.map((post) => ({
            id: post.id,
            type: 'client-post',
            title: post.title || 'Client request',
            description: post.description || '',
            city: post.city || null,
            category: post.category || null,
            clientId: post.client_id,
          })) ?? [];
        setItems(mapped);
      } else {
        const [postsRes, taskersRes, remoteTaskersRes] = await Promise.all([
          supabase
            .from('taskerpost')
            .select(
              `
              id,
              title,
              description,
              tasker_id,
              tasker:tasker!taskerpost_tasker_id_fkey (id, name, city, category)
            `
            ),
          supabase.from('tasker').select('id, name, description, city, category'),
          supabase.from('rtasker').select('id, name, description, city, category'),
        ]);

        if (postsRes.error) throw postsRes.error;
        if (taskersRes.error) throw taskersRes.error;
        if (remoteTaskersRes.error) throw remoteTaskersRes.error;

        const postItems: SearchItem[] =
          postsRes.data?.map((post) => ({
            id: post.id,
            type: 'tasker-post',
            title: post.title || 'Tasker post',
            description: post.description || '',
            city: post.tasker?.city || null,
            category: post.tasker?.category || null,
            taskerId: post.tasker_id,
          })) ?? [];

        const taskerItems: SearchItem[] =
          taskersRes.data?.map((tasker) => ({
            id: tasker.id,
            type: 'tasker',
            title: tasker.name || 'Tasker',
            description: tasker.description || '',
            city: tasker.city || null,
            category: tasker.category || null,
            taskerId: tasker.id,
          })) ?? [];

        const remoteItems: SearchItem[] =
          remoteTaskersRes.data?.map((tasker) => ({
            id: `rt-${tasker.id}`,
            type: 'tasker',
            title: tasker.name || 'Tasker',
            description: tasker.description || '',
            city: tasker.city || null,
            category: tasker.category || null,
            taskerId: tasker.id,
          })) ?? [];

        setItems([...postItems, ...taskerItems, ...remoteItems]);
      }
    } catch (err) {
      console.log('Search fetch error:', err);
      Alert.alert('Error', 'Unable to load search results.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isTaskerMode]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const c = cityFilter.trim().toLowerCase();
    const cat = categoryFilter.trim().toLowerCase();

    return items.filter((item) => {
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q);

      const matchesCity = !c || (item.city || '').toLowerCase().includes(c);
      const matchesCat = !cat || (item.category || '').toLowerCase().includes(cat);
      return matchesQuery && matchesCity && matchesCat;
    });
  }, [items, searchQuery, cityFilter, categoryFilter]);

  const groupedData = useMemo(() => {
    if (!groupByLocation) {
      return [{ city: null as string | null, data: filteredItems }];
    }
    const map = new Map<string, { city: string; data: SearchItem[] }>();
    filteredItems.forEach((item) => {
      const key = (item.city || 'Other').toLowerCase();
      if (!map.has(key)) {
        map.set(key, { city: item.city || 'Other', data: [] });
      }
      map.get(key)!.data.push(item);
    });
    return Array.from(map.values()).sort((a, b) => a.city.localeCompare(b.city));
  }, [filteredItems, groupByLocation]);

  const handleSelectTasker = (item: SearchItem) => {
    if (!item.taskerId) return;
    router.push({ pathname: '/nav/tasker/[id]', params: { id: item.taskerId } });
  };

  const applyToClientPost = async (item: SearchItem) => {
    if (!item.clientId) {
      Alert.alert('Unavailable', 'Client info missing.');
      return;
    }
    const tId = await ensureTasker();
    if (!tId) return;

    setApplyingId(item.id);
    try {
      const { data: existing, error: existingError } = await supabase
        .from('conversations')
        .select('id')
        .eq('client_id', item.clientId)
        .eq('tasker_id', tId)
        .maybeSingle();

      if (existingError) {
        console.log('Conversation lookup error:', existingError);
        Alert.alert('Error', 'Unable to open conversation.');
        return;
      }

      let conversationId = existing?.id;
      if (!conversationId) {
        const { data: inserted, error: insertError } = await supabase
          .from('conversations')
          .insert([{ client_id: item.clientId, tasker_id: tId }])
          .select('id')
          .single();

        if (insertError) {
          console.log('Conversation insert error:', insertError);
          Alert.alert('Error', 'Unable to start conversation.');
          return;
        }
        conversationId = inserted?.id ?? null;
      }

      if (conversationId) {
        router.push({
          pathname: '/tasker/chat/[id]',
          params: { id: conversationId, title: item.title || 'Client' },
        });
      } else {
        Alert.alert('Error', 'Unable to open conversation.');
      }
    } catch (err) {
      console.log('Conversation exception:', err);
      Alert.alert('Error', 'Unable to start conversation.');
    } finally {
      setApplyingId(null);
    }
  };

  const handleUseLocation = async () => {
    try {
      setRequestingLocation(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required to auto-fill the city.');
        return;
      }
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        Alert.alert('Location disabled', 'Please enable location services on your device.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({});
      const places = await Location.reverseGeocodeAsync(position.coords);
      const cityName = places[0]?.city || places[0]?.region || '';
      if (cityName) {
        setCityFilter(cityName);
      }
    } catch (err) {
      console.log('Location error:', err);
      Alert.alert('Error', 'Unable to fetch your location.');
    } finally {
      setRequestingLocation(false);
    }
  };

  const renderCard = (item: SearchItem) => {
    const isClientPost = item.type === 'client-post';

    return (
      <TouchableOpacity
        key={`${item.type}-${item.id}`}
        activeOpacity={isClientPost ? 1 : 0.8}
        style={styles.card}
        onPress={() => {
          if (!isClientPost) handleSelectTasker(item);
        }}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardType}>
            {item.type === 'tasker' ? 'Tasker' : item.type === 'tasker-post' ? 'Tasker post' : 'Client post'}
          </Text>
          {item.city ? <Text style={styles.cardCity}>{item.city}</Text> : null}
        </View>
        <Text style={styles.cardTitle}>{item.title}</Text>
        {item.category ? <Text style={styles.cardMeta}>{item.category}</Text> : null}
        {item.description ? (
          <Text numberOfLines={3} style={styles.cardDesc}>
            {item.description}
          </Text>
        ) : null}

        {isClientPost && (
          <TouchableOpacity
            style={styles.applyBtn}
            disabled={applyingId === item.id}
            onPress={() => applyToClientPost(item)}
          >
            {applyingId === item.id ? (
              <ActivityIndicator color="#0C3A2D" />
            ) : (
              <Text style={styles.applyBtnText}>Apply</Text>
            )}
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.searchRow}>
        <Feather name="search" size={20} color="#999" style={{ marginHorizontal: 8 }} />
        <TextInput
          placeholder={
            isTaskerMode ? 'Search client requests...' : 'Search for taskers or posts...'
          }
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#9CA3AF"
        />
        <TouchableOpacity onPress={() => setFilterVisible(true)}>
          <Ionicons name="filter-outline" size={22} color="#0C3A2D" style={{ marginHorizontal: 8 }} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#0C3A2D" />
          <Text style={styles.loadingText}>Loading results...</Text>
        </View>
      ) : groupedData.every((group) => group.data.length === 0) ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No results match your search.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          {groupedData.map((group, index) => (
            <View key={group.city ?? `group-${index}`} style={{ marginBottom: 18 }}>
              {group.city ? <Text style={styles.groupLabel}>{group.city}</Text> : null}
              {group.data.map((item) => renderCard(item))}
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={filterVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.filterOverlay}
          activeOpacity={1}
          onPressOut={() => setFilterVisible(false)}
        >
          <View style={styles.filterCard}>
            <Text style={styles.filterTitle}>Filters</Text>

            <Text style={styles.filterLabel}>City / Wilaya</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="Enter city"
              value={cityFilter}
              onChangeText={setCityFilter}
            />
            <TouchableOpacity style={styles.locationBtn} onPress={handleUseLocation}>
              {requestingLocation ? (
                <ActivityIndicator color="#0C3A2D" />
              ) : (
                <Text style={styles.locationBtnText}>Use current location</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.filterLabel}>Category</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="Enter category"
              value={categoryFilter}
              onChangeText={setCategoryFilter}
            />

            <TouchableOpacity
              style={[styles.groupBtn, groupByLocation && styles.groupBtnActive]}
              onPress={() => setGroupByLocation((prev) => !prev)}
            >
              <Text style={[styles.groupBtnText, groupByLocation && styles.groupBtnTextActive]}>
                {groupByLocation ? 'Grouped by location' : 'Group by location'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.applyFilterBtn} onPress={() => setFilterVisible(false)}>
              <Text style={styles.applyFilterText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6', paddingHorizontal: 16, paddingTop: 50 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 6,
    marginBottom: 16,
  },
  searchInput: { flex: 1, height: 44, color: '#111' },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20 },
  loadingText: { color: '#0C3A2D', fontWeight: '600' },
  emptyBox: { marginTop: 30, alignItems: 'center' },
  emptyText: { color: '#6B7280', fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  cardType: { color: '#6B7280', fontWeight: '600' },
  cardCity: { color: '#0C3A2D', fontWeight: '700' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0C3A2D' },
  cardMeta: { color: '#2563EB', fontWeight: '600', marginTop: 2 },
  cardDesc: { color: '#4B5563', marginTop: 6, lineHeight: 18 },
  applyBtn: {
    marginTop: 12,
    backgroundColor: '#FBBF24',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  applyBtnText: { color: '#0C3A2D', fontWeight: '700' },
  groupLabel: { color: '#0C3A2D', fontWeight: '700', marginBottom: 6 },
  filterOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  filterCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  filterTitle: { fontSize: 18, fontWeight: '700', color: '#0C3A2D', marginBottom: 12 },
  filterLabel: { color: '#0C3A2D', fontWeight: '600', marginTop: 10 },
  filterInput: {
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
  },
  locationBtn: {
    marginTop: 10,
    backgroundColor: '#E0F2FE',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  locationBtnText: { color: '#0369A1', fontWeight: '600' },
  groupBtn: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#0C3A2D',
    alignItems: 'center',
  },
  groupBtnActive: {
    backgroundColor: '#0C3A2D',
  },
  groupBtnText: { color: '#0C3A2D', fontWeight: '700' },
  groupBtnTextActive: { color: '#fff' },
  applyFilterBtn: {
    marginTop: 16,
    backgroundColor: '#0C3A2D',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  applyFilterText: { color: '#fff', fontWeight: '700' },
});
