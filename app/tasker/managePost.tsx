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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../config/supabaseClient';

export default function ManagePost() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = Boolean(id);

  const [taskerId, setTaskerId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [existingImagePath, setExistingImagePath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [prefillLoading, setPrefillLoading] = useState(true);

  const ensureTasker = useCallback(async () => {
    try {
      const cachedId = await AsyncStorage.getItem('taskerId');
      if (cachedId) {
        setTaskerId(cachedId);
        return cachedId;
      }

      const { data: sessionData, error } = await supabase.auth.getSession();

      if (error) {
        console.log('Auth check failed:', error);
        router.replace('/tasker/taskLog');
        return null;
      }

      const sessionId = sessionData.session?.user?.id || null;

      if (!sessionId) {
        router.replace('/tasker/taskLog');
        return null;
      }

      await AsyncStorage.setItem('taskerId', sessionId);
      setTaskerId(sessionId);
      return sessionId;
    } catch (err) {
      console.log('Auth check failed:', err);
      router.replace('/tasker/taskLog');
      return null;
    }
  }, [router]);

  const resolvePicture = (value: string | null) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    const withoutBase = trimmed.replace(
      /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/post\//i,
      ''
    );
    const cleaned = withoutBase.replace(/^post\//i, '').replace(/^\/+/, '');
    const { data } = supabase.storage.from('post').getPublicUrl(cleaned);
    return data?.publicUrl || trimmed;
  };

  const pickImage = async () => {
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
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri: string, tId: string) => {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    const fileData = new Uint8Array(buffer);

    const ext = uri.split('.').pop() || 'jpg';
    const fileName = `tasker-${tId}-${Date.now()}.${ext}`;
    const filePath = `taskerpost/${fileName}`;

    const { error } = await supabase.storage
      .from('post')
      .upload(filePath, fileData, {
        contentType: 'image/jpeg',
      });

    if (error) throw error;

    const { data } = supabase.storage.from('post').getPublicUrl(filePath);
    return { publicUrl: data?.publicUrl || null, path: filePath };
  };

  const loadPost = useCallback(
    async (tId: string) => {
      if (!isEdit || !id) {
        setPrefillLoading(false);
        return;
      }
      setPrefillLoading(true);
      try {
        const { data, error } = await supabase
          .from('taskerpost')
          .select('id, title, description, pictures, tasker_id')
          .eq('id', id)
          .eq('tasker_id', tId)
          .maybeSingle();

        if (error || !data) {
          Alert.alert('Error', 'Could not load this post.');
          router.back();
          return;
        }

        setTitle(data.title || '');
        setDescription(data.description || '');
        setExistingImagePath(data.pictures || null);
      } catch (err) {
        console.log('Error loading post:', err);
        Alert.alert('Error', 'Could not load this post.');
        router.back();
      } finally {
        setPrefillLoading(false);
      }
    },
    [id, isEdit, router]
  );

  useEffect(() => {
    (async () => {
      const tId = await ensureTasker();
      if (tId) {
        loadPost(tId);
      }
    })();
  }, [ensureTasker, loadPost]);

  useFocusEffect(
    useCallback(() => {
      const run = async () => {
        const tId = await ensureTasker();
        if (tId) loadPost(tId);
      };
      run();
    }, [ensureTasker, loadPost])
  );

  const handleSave = async () => {
    const tId = await ensureTasker();

    if (!tId) {
      Alert.alert('Tasker ID missing', 'Please log in again as a tasker.', [
        { text: 'OK', onPress: () => router.replace('/tasker/taskLog') },
      ]);
      return;
    }
    setTaskerId(tId);
    await AsyncStorage.setItem('taskerId', tId);
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing info', 'Title and description are required.');
      return;
    }

    setLoading(true);
    try {
      let picturePath = existingImagePath;

      if (imageUri) {
        const uploadResult = await uploadImage(imageUri, tId);
        picturePath = uploadResult.path || uploadResult.publicUrl || null;
      }

      const debugCtx = { tId, picturePath };

      if (isEdit && id) {
        const { error } = await supabase
          .from('taskerpost')
          .update({
            title,
            description,
            pictures: picturePath,
          })
          .eq('id', id)
          .eq('tasker_id', tId);

        if (error) {
          console.log('SUPABASE taskerpost update error', { error, debugCtx });
          Alert.alert('Error', error.message || 'Failed to update post.');
          return;
        }
      } else {
        const { error } = await supabase.from('taskerpost').insert([
          {
            title,
            description,
            pictures: picturePath,
            tasker_id: tId,
          },
        ]);

        if (error) {
          console.log('SUPABASE taskerpost insert error', { error, debugCtx });
          Alert.alert('Error', error.message || 'Failed to create post.');
          return;
        }
      }

      router.replace('/tasker/posts');
    } catch (err) {
      console.log('Save error:', err);
      Alert.alert('Error', 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const headerTitle = isEdit ? 'Edit Post' : 'Create Post';
  const previewUri = imageUri || resolvePicture(existingImagePath);

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={26} color="#0C3A2D" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <View style={{ width: 26 }} />
        </View>

        {prefillLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#0C3A2D" />
            <Text style={styles.loadingText}>Loading post...</Text>
          </View>
        ) : (
          <>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              placeholder="Post title"
              placeholderTextColor="#9CA3AF"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, { height: 120, textAlignVertical: 'top' }]}
              placeholder="Describe your service"
              placeholderTextColor="#9CA3AF"
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.label}>Cover image</Text>
            <TouchableOpacity style={styles.uploadBox} onPress={pickImage}>
              {previewUri ? (
                <Image source={{ uri: previewUri }} style={styles.imagePreview} />
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <Ionicons name="image-outline" size={30} color="#9CA3AF" />
                  <Text style={styles.uploadText}>Tap to select image</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveText}>{isEdit ? 'Update Post' : 'Create Post'}</Text>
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
  label: { color: '#0C3A2D', fontWeight: '600', marginTop: 12 },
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
  uploadBox: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 6,
    height: 180,
    overflow: 'hidden',
  },
  uploadPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadText: { color: '#6B7280' },
  imagePreview: { width: '100%', height: '100%' },
  saveBtn: {
    backgroundColor: '#0C3A2D',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 18,
  },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loadingText: { color: '#0C3A2D', fontWeight: '600' },
});
