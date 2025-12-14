import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../config/supabaseClient';

type TabKey = 'home' | 'posts' | 'wallet' | 'messages';

const ACTIVE_DOT_COLOR = '#87A88E';
const BAR_COLOR = '#0B3A2F';
const HOME_ACTIVE = '#6F9A76';
const ACTIVE_CIRCLE_SIZE = 68;
const ACTIVE_CIRCLE_RADIUS = ACTIVE_CIRCLE_SIZE / 2;

const tabRoutes: Record<TabKey, string> = {
  home: '/nav/nav2',
  posts: '/tasker/posts',
  wallet: '/tasker/wallet',
  messages: '/tasker/messages',
};

const getActiveTab = (path: string): TabKey => {
  if (path.startsWith('/tasker/wallet')) return 'wallet';
  if (path.startsWith('/tasker/messages')) return 'messages';
  if (path.startsWith('/tasker/posts')) return 'posts';
  return 'home';
};

export default function TaskerBottomNavBar() {
  const router = useRouter();
  const pathname = usePathname();
  const [barWidth, setBarWidth] = useState(0);
  const [hasUnread, setHasUnread] = useState(false);

  const [tabCenters, setTabCenters] = useState<Record<TabKey, number>>({
    home: 0,
    posts: 0,
    wallet: 0,
    messages: 0,
  });

  const activeTab = useMemo(() => getActiveTab(pathname), [pathname]);

  const handlePress = (tab: TabKey) => {
    if (tab === activeTab) return;
    router.replace(tabRoutes[tab]);
  };

  useEffect(() => {
    let cancelled = false;
    const fetchUnread = async () => {
      try {
        const taskerId = await AsyncStorage.getItem('taskerId');
        if (!taskerId) {
          if (!cancelled) setHasUnread(false);
          return;
        }

        const { data, error } = await supabase
          .from('conversations')
          .select(`
            id,
            messages:messages (
              sender_type,
              created_at
            )
          `)
          .eq('tasker_id', taskerId)
          .order('created_at', { referencedTable: 'messages', ascending: false })
          .limit(1, { referencedTable: 'messages' });

        if (cancelled) return;
        if (error) {
          console.log('Tasker unread fetch error:', error);
          setHasUnread(false);
          return;
        }
        const unread = data?.some(
          (conv: any) => conv.messages?.[0]?.sender_type === 'client'
        );
        setHasUnread(unread ?? false);
      } catch (err) {
        if (!cancelled) {
          console.log('Tasker unread fetch exception:', err);
          setHasUnread(false);
        }
      }
    };
    fetchUnread();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const recordCenter = (tab: TabKey) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setTabCenters((prev) => ({ ...prev, [tab]: x + width / 2 }));
  };

  const activeX = useMemo(() => {
    const center = tabCenters[activeTab];
    if (center) return center;
    return barWidth / 2;
  }, [activeTab, tabCenters, barWidth]);

  const indicatorLeft = useMemo(() => {
    const raw = activeX - ACTIVE_CIRCLE_RADIUS;
    return Math.min(
      Math.max(raw, 0),
      Math.max(barWidth - ACTIVE_CIRCLE_SIZE, 0)
    );
  }, [activeX, barWidth]);

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View
        style={styles.barWrapper}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      >
        <View
          pointerEvents="none"
          style={[
            styles.activeCircle,
            {
              left: indicatorLeft,
              backgroundColor: HOME_ACTIVE,
              borderColor: BAR_COLOR,
            },
          ]}
        />

        <View style={styles.bar}>
          <TouchableOpacity
            style={styles.tab}
            onPress={() => handlePress('posts')}
            activeOpacity={0.85}
            onLayout={recordCenter('posts')}
          >
            <View
              style={[
                styles.iconWrap,
                activeTab === 'posts' && styles.iconWrapActive,
                { zIndex: activeTab === 'posts' ? 20 : 5 },
              ]}
            >
              <Ionicons
                name={activeTab === 'posts' ? 'albums' : 'albums-outline'}
                size={32}
                color="#D9D9D9"
              />
            </View>
            <Text style={styles.label}>my posts</Text>
            {activeTab === 'posts' && <View style={styles.dot} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tab}
            onPress={() => handlePress('home')}
            activeOpacity={0.85}
            onLayout={recordCenter('home')}
          >
            <View
              style={[
                styles.iconWrap,
                activeTab === 'home' && styles.iconWrapActive,
                { zIndex: activeTab === 'home' ? 20 : 5 },
              ]}
            >
              <Ionicons
                name={activeTab === 'home' ? 'home' : 'home-outline'}
                size={32}
                color="#E5E5E5"
              />
            </View>
            <Text style={styles.label}>home</Text>
            {activeTab === 'home' && <View style={styles.dot} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tab}
            onPress={() => handlePress('wallet')}
            activeOpacity={0.85}
            onLayout={recordCenter('wallet')}
          >
            <View
              style={[
                styles.iconWrap,
                activeTab === 'wallet' && styles.iconWrapActive,
                { zIndex: activeTab === 'wallet' ? 20 : 5 },
              ]}
            >
              <Ionicons
                name={activeTab === 'wallet' ? 'wallet' : 'wallet-outline'}
                size={32}
                color="#D9D9D9"
              />
            </View>
            <Text style={styles.label}>wallet</Text>
            {activeTab === 'wallet' && <View style={styles.dot} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tab}
            onPress={() => handlePress('messages')}
            activeOpacity={0.85}
            onLayout={recordCenter('messages')}
          >
            <View
              style={[
                styles.iconWrap,
                activeTab === 'messages' && styles.iconWrapActive,
                { zIndex: activeTab === 'messages' ? 20 : 5 },
              ]}
            >
            <Ionicons
              name={
                activeTab === 'messages'
                  ? 'chatbubble-ellipses'
                  : 'chatbubble-ellipses-outline'
              }
              size={32}
              color="#D9D9D9"
            />
            {hasUnread && activeTab !== 'messages' ? <View style={styles.badge} /> : null}
            </View>
            <Text style={styles.label}>messages</Text>
            {activeTab === 'messages' && <View style={styles.dot} />}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    alignItems: 'center',
    zIndex: 15,
  },
  barWrapper: {
    width: '90%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BAR_COLOR,
    borderRadius: 26,
    paddingHorizontal: 12,
    paddingVertical: 12,
    elevation: 10,
    zIndex: 0,
    position: 'relative',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    zIndex: 5,
  },
  iconWrapActive: {
    transform: [{ translateY: -4 }],
  },
  label: {
    color: '#D9D9D9',
    fontSize: 12,
    marginTop: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ACTIVE_DOT_COLOR,
    marginTop: 3,
    zIndex: 10,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F40B10',
    borderWidth: 2,
    borderColor: BAR_COLOR,
  },

});
