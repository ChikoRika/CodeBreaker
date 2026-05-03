// app/_layout.tsx
import { Stack } from "expo-router";
import { GameProvider } from "../context/GameContext"; // 새 심장 불러오기
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {/* 모든 화면을 우리 새 심장(GameProvider)으로 감쌉니다 */}
        <GameProvider>
          <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="dungeon-move" options={{ headerShown: false }} />
            <Stack.Screen name="battle" options={{ headerShown: false }} />
            <Stack.Screen name="codex" options={{ headerShown: false }} />
            <Stack.Screen name="summon" options={{ headerShown: false }} />
            <Stack.Screen name="battle-ready" options={{ headerShown: false }} />
          </Stack>
        </GameProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}