import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';

type TaskerRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  category: string | null;
  description: string | null;
  profile_picture: string | null;
  idpicture: string | null;
};

const resolveProfilePicture = (value: string | null) => {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  // If already a public storage URL, re-expose through Supabase helper
  const storageMatch = trimmed.match(
    /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/i
  );
  if (storageMatch) {
    const [, bucket, path] = storageMatch;
    const cleanedPath = path.replace(/^\/+/, '');
    const { data } = supabase.storage.from(bucket).getPublicUrl(cleanedPath);
    return data?.publicUrl ?? trimmed;
  }

  const cleaned = trimmed.replace(/^profile-pictures\//i, '').replace(/^\/+/, '');
  const { data } = supabase.storage.from('profile-pictures').getPublicUrl(cleaned);
  return data?.publicUrl ?? trimmed;
};

const resolveIdPicture = (value: string | null) => {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const storageMatch = trimmed.match(
    /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/i
  );
  if (storageMatch) {
    const [, bucket, path] = storageMatch;
    const cleanedPath = path.replace(/^\/+/, '');
    const { data } = supabase.storage.from(bucket).getPublicUrl(cleanedPath);
    return data?.publicUrl ?? trimmed;
  }
  const cleaned = trimmed.replace(/^id-pictures\//i, '').replace(/^\/+/, '');
  const { data } = supabase.storage.from('id-pictures').getPublicUrl(cleaned);
  return data?.publicUrl ?? trimmed;
};

export default function TaskerAccount() {
  const router = useRouter();
  const [taskerId, setTaskerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [newProfileUri, setNewProfileUri] = useState<string | null>(null);
  const [idPic, setIdPic] = useState<string | null>(null);
  const [newIdUri, setNewIdUri] = useState<string | null>(null);

  // Prefill quickly from cache before hitting the network
  useEffect(() => {
    (async () => {
      const cachedName = await AsyncStorage.getItem('taskerName');
      const cachedEmail = await AsyncStorage.getItem('taskerEmail');
      const cachedPhone = await AsyncStorage.getItem('taskerPhone');
      const cachedProfile = await AsyncStorage.getItem('taskerProfilePic');

      if (cachedName) setName(cachedName);
      if (cachedEmail) setEmail(cachedEmail);
      if (cachedPhone) setPhone(cachedPhone);
      if (cachedProfile) setProfilePic(cachedProfile);
    })();
  }, []);

  const ensureTasker = useCallback(async (): Promise<string | null> => {
    try {
      const { data: sessionData, error } = await supabase.auth.getSession();
      if (error) console.log('Session error:', error);

      let sessionId = sessionData.session?.user?.id ?? null;
      if (!sessionId) {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) console.log('Refresh session error:', refreshError);
        sessionId = refreshed?.session?.user?.id ?? null;
      }

      if (sessionId) {
        await AsyncStorage.setItem('taskerId', sessionId);
        setTaskerId(sessionId);
        return sessionId;
      }

      Alert.alert('Session expired', 'Please log in again.');
      router.replace('/tasker/taskLog');
      return null;
    } catch (err) {
      console.log('ensureTasker error:', err);
      router.replace('/tasker/taskLog');
      return null;
    }
  }, [router]);

  const loadTasker = useCallback(
    async (id: string) => {
      setLoading(true);
      try {
        let { data, error } = await supabase
          .from('tasker')
          .select('id, name, email, phone, category, description, profile_picture, idpicture')
          .eq('id', id)
          .maybeSingle();

        // Clone to avoid mutating a frozen object from the client
        let record: TaskerRow | null = data ? ({ ...data } as TaskerRow) : null;

        if (!record) {
          // Try a fallback lookup by authed email if the id lookup is empty (null error)
          const {
            data: { user },
          } = await supabase.auth.getUser();
          const emailToLookup = user?.email;
          if (emailToLookup) {
            const { data: byEmail, error: emailError } = await supabase
              .from('tasker')
              .select('id, name, email, phone, category, description, profile_picture, idpicture')
              .eq('email', emailToLookup)
              .maybeSingle();

            if (byEmail) {
              // Update cached id if different
              if (byEmail.id && byEmail.id !== id) {
                setTaskerId(byEmail.id);
                await AsyncStorage.setItem('taskerId', byEmail.id);
              }
              record = { ...(byEmail as TaskerRow) };
            } else if (emailError) {
              console.log('loadTasker fallback error:', emailError);
            }
          }
        }

        if (error || !record) {
          console.log('loadTasker fetch error:', error);
          Alert.alert(
            'Account not found',
            'We could not find your tasker profile. Please complete signup or contact support.'
          );
          return;
        }

        setName(record.name || '');
        setEmail(record.email || '');
        setPhone(record.phone || '');
        setCategory(record.category || '');
        setDescription(record.description || '');

        const resolved = resolveProfilePicture(record.profile_picture ?? null);
        setProfilePic(resolved || null);
        await AsyncStorage.setItem('taskerProfilePic', resolved || '');

        const resolvedId = resolveIdPicture(record.idpicture ?? null);
        setIdPic(resolvedId || null);
      } catch (err) {
        console.log('loadTasker error:', err);
        Alert.alert('Error', 'Unable to load your account info.');
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const init = async () => {
      const id = await ensureTasker();
      if (id) {
        loadTasker(id);
      }
    };
    init();
  }, [ensureTasker, loadTasker]);

  const pickProfileImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setNewProfileUri(result.assets[0].uri);
    }
  };

  const pickIdImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setNewIdUri(result.assets[0].uri);
    }
  };

  const uploadProfileImage = async (uri: string, id: string) => {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    const fileData = new Uint8Array(buffer);
    const ext = uri.split('.').pop() || 'jpg';
    const fileName = `tasker-${id}-${Date.now()}.${ext}`;
    const filePath = `profile-pictures/${fileName}`;

    const { error } = await supabase.storage
      .from('profile-pictures')
      .upload(filePath, fileData, { contentType: 'image/jpeg' });

    if (error) throw error;

    const { data } = supabase.storage.from('profile-pictures').getPublicUrl(filePath);
    return data?.publicUrl || null;
  };

  const uploadIdImage = async (uri: string, id: string) => {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    const fileData = new Uint8Array(buffer);
    const ext = uri.split('.').pop() || 'jpg';
    const fileName = `tasker-${id}-id-${Date.now()}.${ext}`;
    const filePath = `id-pictures/${fileName}`;

    const { error } = await supabase.storage
      .from('id-pictures')
      .upload(filePath, fileData, { contentType: 'image/jpeg' });

    if (error) throw error;

    const { data } = supabase.storage.from('id-pictures').getPublicUrl(filePath);
    return data?.publicUrl || null;
  };

  const handleSave = async () => {
    const id = taskerId ?? (await ensureTasker());
    if (!id) return;

    if (!name.trim()) {
      Alert.alert('Missing info', 'Name is required.');
      return;
    }

    setSaving(true);
    try {
      let finalProfile = profilePic;
      if (newProfileUri) {
        finalProfile = await uploadProfileImage(newProfileUri, id);
      }

      let finalIdPic = idPic;
      if (newIdUri) {
        finalIdPic = await uploadIdImage(newIdUri, id);
      }

      const { error } = await supabase
        .from('tasker')
        .update({
          name,
          phone,
          category,
          description,
          profile_picture: finalProfile,
          idpicture: finalIdPic,
        })
        .eq('id', id);

      if (error) {
        console.log('update tasker error:', error);
        Alert.alert('Error', error.message || 'Could not update account.');
        return;
      }

      setProfilePic(finalProfile || null);
      setNewProfileUri(null);
      setIdPic(finalIdPic || null);
      setNewIdUri(null);

      await AsyncStorage.multiSet([
        ['taskerName', name],
        ['taskerFullname', name],
        ['taskerEmail', email || ''],
        ['taskerPhone', phone || ''],
        ['taskerProfilePic', finalProfile || ''],
      ]);

      // Refresh from DB to ensure the UI stays in sync (and pulls any DB defaults)
      await loadTasker(id);

      Alert.alert('Saved', 'Your account has been updated.');
    } catch (err) {
      console.log('Save account error:', err);
      Alert.alert('Error', 'Could not update account.');
    } finally {
      setSaving(false);
    }
  };

  const previewUri = newProfileUri || profilePic;
  const previewIdUri = newIdUri || idPic;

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
            <Text style={styles.label}>Profile picture</Text>
            <TouchableOpacity style={styles.avatarBox} onPress={pickProfileImage}>
              {previewUri ? (
                <Image source={{ uri: previewUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="image-outline" size={30} color="#9CA3AF" />
                  <Text style={styles.avatarText}>Tap to add a photo</Text>
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.label}>ID picture</Text>
            <TouchableOpacity style={styles.avatarBox} onPress={pickIdImage}>
              {previewIdUri ? (
                <Image source={{ uri: previewIdUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="card-outline" size={30} color="#9CA3AF" />
                  <Text style={styles.avatarText}>Tap to add ID photo</Text>
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.label}>Full name</Text>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={setName}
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

            <Text style={styles.label}>Category</Text>
            <TextInput
              style={styles.input}
              placeholder="Your category"
              placeholderTextColor="#9CA3AF"
              value={category}
              onChangeText={setCategory}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, { height: 120, textAlignVertical: 'top' }]}
              placeholder="Describe your services"
              placeholderTextColor="#9CA3AF"
              multiline
              value={description}
              onChangeText={setDescription}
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
  avatarBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 6,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  avatarText: { color: '#6B7280', fontWeight: '600' },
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
