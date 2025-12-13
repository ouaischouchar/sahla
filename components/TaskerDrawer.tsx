import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type Props = {
  visible: boolean;
  username?: string;
  email?: string;
  onClose: () => void;
  onLogout: () => void;
  onPressAccount?: () => void;
};

const TaskerDrawer = ({
  visible,
  username = 'Tasker',
  email = 'Signed in',
  onClose,
  onLogout,
  onPressAccount,
}: Props) => {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity
        style={styles.drawerOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.drawer}>
          <View style={styles.drawerHeader}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {(username || 'T').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={styles.drawerName}>{username || 'Tasker'}</Text>
              <Text style={styles.drawerEmail}>{email || 'Signed in'}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.drawerItem}
            onPress={() => {
              onPressAccount?.();
              onClose();
            }}
          >
            <Ionicons name="person-circle-outline" size={22} color="#0C3A2D" />
            <Text style={styles.drawerItemText}>Account</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.drawerItem} onPress={onLogout}>
            <Ionicons name="log-out-outline" size={22} color="#0C3A2D" />
            <Text style={styles.drawerItemText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

export default TaskerDrawer;

const styles = StyleSheet.create({
  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    flexDirection: 'row',
  },
  drawer: {
    width: '70%',
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingHorizontal: 18,
    paddingBottom: 30,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 12,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#0C3A2D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  drawerName: { color: '#0C3A2D', fontSize: 16, fontWeight: 'bold' },
  drawerEmail: { color: '#666', fontSize: 12 },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  drawerItemText: { fontSize: 15, color: '#0C3A2D' },
});
