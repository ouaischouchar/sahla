import React from 'react';
import { FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useRouter } from "expo-router";

const accounts = [
  { id: '1', name: 'John Doe', email: 'john.doe@gmail.com', avatar: 'https://i.pravatar.cc/150?img=1' },
  { id: '2', name: 'Jane Smith', email: 'jane.smith@gmail.com', avatar: 'https://i.pravatar.cc/150?img=2' },
  { id: '3', name: 'Alex Johnson', email: 'alex.johnson@gmail.com', avatar: 'https://i.pravatar.cc/150?img=3' },
];

export default function ChooseAccountScreen() {
  const handleSelect = (account: typeof accounts[0]) => {
    console.log('Selected account:', account);
    // Here you would trigger login logic
  };
const router = useRouter();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Choose an account</Text>
      <FlatList
        data={accounts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.accountRow} onPress={() => router.push("/nav/nav1")}>
            <Image source={{ uri: item.avatar }} style={styles.avatar} />
            <View>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.email}>{item.email}</Text>
            </View>
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      <TouchableOpacity style={styles.addAccount}>
        <Text style={styles.addText}>Use another account</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  accountRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  avatar: { width: 50, height: 50, borderRadius: 25, marginRight: 15 },
  name: { fontSize: 16, fontWeight: '500' },
  email: { fontSize: 14, color: '#666' },
  separator: { height: 1, backgroundColor: '#eee' },
  addAccount: { marginTop: 30, alignItems: 'center' },
  addText: { color: '#1a73e8', fontSize: 16 },
});
