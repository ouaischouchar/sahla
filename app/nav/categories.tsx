import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';
import TaskerBottomNavBar from '../../components/TaskerBottomNavBar';
import { SvgUri } from 'react-native-svg';

export default function CategoriesScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<{ id: string; name: string; logo?: string | null; isSvg?: boolean }[]>([]);
  const [loading, setLoading] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const resolveCategoryLogo = (value: string | null) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;

    const withoutBase = trimmed.replace(
      /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/rtasker\//i,
      ''
    );
    const cleanedPath = withoutBase.replace(/^rtasker\//i, '').replace(/^\/+/, '');
    const { data } = supabase.storage.from('rtasker').getPublicUrl(cleanedPath);
    return data?.publicUrl || trimmed;
  };
  const decorateLogo = (value: string | null) => {
    const resolved = resolveCategoryLogo(value);
    const lower = resolved ? resolved.toLowerCase() : '';
    const isSvg =
      lower.includes('.svg') ||
      lower.includes('format=svg') ||
      lower.includes('svg+xml');
    return { resolved, isSvg };
  };

  useEffect(() => {
    const ensureAuthenticated = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const storedId = await AsyncStorage.getItem('taskerId');

        if (!sessionData.session && !storedId) {
          router.replace('/tasker/taskLog');
          return;
        }

        if (sessionData.session?.user?.id && !storedId) {
          await AsyncStorage.setItem('taskerId', sessionData.session.user.id);
        }
      } catch (err) {
        console.log('DEBUG-AUTH-CAT: Auth check failed:', err);
      } finally {
        setAuthChecked(true);
      }
    };

    ensureAuthenticated();
  }, [router]);

  useEffect(() => {
    if (!authChecked) return;

    const fetchAllCategories = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('category')
          .select('id, category, logo');

        if (error) {
          console.log('Error fetching all categories:', error.message);
          setCategories([]);
          return;
        }

        const normalized = (data || []).map((item, idx) => {
          // Prefer the explicit "category" column (per DB), then fall back to other potential fields.
          const displayName =
            item?.category ??
            `Category ${idx + 1}`;
          const logoInfo = decorateLogo(item?.logo || null);

          return {
            id: item?.id || `${displayName}-${idx}`,
            name: displayName,
            logo: logoInfo.resolved,
            isSvg: logoInfo.isSvg,
          };
        });

        setCategories(normalized);
      } catch (err) {
        console.log('Unexpected error fetching all categories:', err);
        setCategories([]);
      } finally {
        setLoading(false);
      }
    };

    fetchAllCategories();
  }, [authChecked]);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={26} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>All Categories</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.statusRow}>
            <ActivityIndicator color="#0C3A2D" />
            <Text style={styles.statusText}>Loading categories...</Text>
          </View>
        ) : categories.length === 0 ? (
          <Text style={styles.emptyText}>No categories available.</Text>
        ) : (
          <View style={styles.grid}>
            {categories.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={styles.card}
                onPress={() => router.push({ pathname: '/nav/taskers', params: { category: c.name } })}
              >
                {c.logo ? (
                  c.isSvg ? (
                    <SvgUri uri={c.logo} width={36} height={36} fill="#0C3A2D" color="#0C3A2D" stroke="#0C3A2D" />
                  ) : (
                    <Image source={{ uri: c.logo }} style={styles.cardLogo} />
                  )
                ) : (
                  <Ionicons name="grid-outline" size={24} color="#0C3A2D" />
                )}
                <Text style={styles.cardText}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <TaskerBottomNavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 24 },
  header: {
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#E6E6E6',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0C3A2D' },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  statusText: { marginLeft: 8, color: '#0C3A2D', fontWeight: '600' },
  emptyText: { marginTop: 20, color: '#0C3A2D', fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12 },
  card: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 12,
  },
  cardLogo: { width: 36, height: 36, borderRadius: 18, marginBottom: 6, backgroundColor: '#f4f4f4' },
  cardText: { marginTop: 8, color: '#0C3A2D', fontWeight: '600', textAlign: 'center' },
});
