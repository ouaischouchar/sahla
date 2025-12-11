import { Stack } from "expo-router";

export default function Layout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Écran d'accueil */}
      <Stack.Screen name="welcome/weelcom" />

      {/* Login Client */}
      <Stack.Screen name="client/clientLog" />

      {/* Login Tasker */}
      <Stack.Screen name="tasker/taskLog" />
    </Stack>
  );
}
