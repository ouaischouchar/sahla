import { Stack } from 'expo-router';

export default function NavLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="nav1" />
      <Stack.Screen name="nav2" />
      <Stack.Screen name="categories" />
      <Stack.Screen name="taskers" />
      <Stack.Screen name="posts" />
      <Stack.Screen name="tasker/[id]" />
    </Stack>
  );
}
