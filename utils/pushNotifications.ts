import { Platform } from 'react-native';
import Constants from 'expo-constants';
import supabase from '../config/supabaseClient';

type UserType = 'client' | 'tasker';

const loadNotificationsModule = async () => {
  if (Platform.OS === 'web') return null;
  try {
    const mod = await import('expo-notifications');
    return mod;
  } catch (err) {
    console.log('expo-notifications load error:', err);
    return null;
  }
};

export const registerPushToken = async (userType: UserType, userId: string | null | undefined) => {
  if (!userId || Platform.OS === 'web') return null;

  // Expo Go (store client) no longer supports registering device push tokens.
  const isExpoGo =
    Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';
  if (isExpoGo) {
    console.log('Skipping push token registration: remote pushes require a development build.');
    return null;
  }

  const Notifications = await loadNotificationsModule();
  if (!Notifications) return null;

  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const result = await Notifications.requestPermissionsAsync();
      status = result.status;
    }
    if (status !== 'granted') return null;

    const projectId =
      (Constants?.expoConfig as any)?.extra?.eas?.projectId ??
      (Constants as any)?.easConfig?.projectId ??
      undefined;

    const tokenResponse = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const token = tokenResponse.data;
    if (!token) return null;

    const { error } = await supabase
      .from(userType)
      .update({ push_token: token })
      .eq('id', userId);

    if (error) {
      console.log('Failed to store push token:', error);
      return null;
    }

    return token;
  } catch (err) {
    console.log('registerPushToken error:', err);
    return null;
  }
};

export const sendPushNotification = async (
  targetType: UserType,
  targetId: string | null | undefined,
  title: string,
  body: string
) => {
  if (!targetId) return;
  try {
    const { data, error } = await supabase
      .from(targetType)
      .select('push_token')
      .eq('id', targetId)
      .maybeSingle();

    if (error || !data?.push_token) {
      if (error) console.log('fetch push token error:', error);
      return;
    }

    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: data.push_token,
        title,
        body,
        sound: 'default',
      }),
    });
  } catch (err) {
    console.log('sendPushNotification error:', err);
  }
};
