import React from 'react';
import { FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import TaskerBottomNavBar from '../../components/TaskerBottomNavBar';
import ahmed from '../../assets/ahmed.jpg';
import sara from '../../assets/sara.avif';
import ali from '../../assets/ali.jpg';

const threads = [
  { id: '1', name: 'Ahmed Salem', last: 'Can we schedule for Sunday?', time: '3m', avatar: ahmed },
  { id: '2', name: 'Sara Lee', last: 'I sent the pictures.', time: '12m', avatar: sara },
  { id: '3', name: 'Mohamed Ali', last: 'Great job on the install!', time: '1d', avatar: ali },
];

export default function TaskerMessages() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/nav/nav2')}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.title}>Messages</Text>
        <TouchableOpacity onPress={() => router.push('/tasker/posts')}>
          <Ionicons name="albums-outline" size={22} color="#0C3A2D" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={threads}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row}>
            <Image source={item.avatar} style={styles.avatar} />
            <View style={{ flex: 1 }}>
              <View style={styles.rowTop}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.time}>{item.time}</Text>
              </View>
              <Text style={styles.last} numberOfLines={1}>
                {item.last}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      />

      <TaskerBottomNavBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6', paddingHorizontal: 16, paddingTop: 50 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { fontSize: 15, fontWeight: '600', color: '#0C3A2D' },
  time: { color: '#6B7280', fontSize: 12 },
  last: { color: '#4B5563', marginTop: 4 },
});
