import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';

type Props = {
  visible: boolean;
  username?: string;
  email?: string;
  avatarUrl?: string | null;
  language?: 'en' | 'ar';
  onChangeLanguage?: (lang: 'en' | 'ar') => void;
  onClose: () => void;
  onLogout: () => void;
  onPressAccount?: () => void;
};

const TaskerDrawer = ({
  visible,
  username = 'Tasker',
  email = 'Signed in',
  avatarUrl = null,
  language = 'en',
  onChangeLanguage,
  onClose,
  onLogout,
  onPressAccount,
}: Props) => {
  const safeAvatar = avatarUrl?.trim() || null;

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
              {safeAvatar ? (
                <Image source={{ uri: safeAvatar }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>
                  {(username || 'T').charAt(0).toUpperCase()}
                </Text>
              )}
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

          <View style={styles.drawerItem}>
            <Ionicons name="language" size={22} color="#0C3A2D" style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.drawerItemText}>Language</Text>
              <Text style={styles.drawerSubText}>
                {language === 'ar' ? 'Arabic' : 'English'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                style={[styles.chip, language === 'en' && styles.chipActive]}
                onPress={() => onChangeLanguage?.('en')}
              >
                <Text
                  style={[
                    styles.chipText,
                    language === 'en' && { color: '#0C3A2D', fontWeight: '700' },
                  ]}
                >
                  EN
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, language === 'ar' && styles.chipActive]}
                onPress={() => onChangeLanguage?.('ar')}
              >
                <Text
                  style={[
                    styles.chipText,
                    language === 'ar' && { color: '#0C3A2D', fontWeight: '700' },
                  ]}
                >
                  AR
                </Text>
              </TouchableOpacity>
            </View>
          </View>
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
  avatarImage: { width: 46, height: 46, borderRadius: 23 },
  drawerName: { color: '#0C3A2D', fontSize: 16, fontWeight: 'bold' },
  drawerEmail: { color: '#666', fontSize: 12 },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  drawerItemText: { fontSize: 15, color: '#0C3A2D' },
  drawerSubText: { fontSize: 12, color: '#6B7280' },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  chipActive: {
    backgroundColor: '#FBBF24',
  },
  chipText: {
    color: '#111827',
    fontWeight: '600',
    fontSize: 12,
  },
});
