import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";

export function GameErrorFallback({ error, resetError }: { error: Error; resetError: () => void }) {
  const handleGoHome = () => {
    resetError();
    router.replace("/");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>⚔️</Text>
      <Text style={styles.title}>전투 오류 발생</Text>
      <Text style={styles.message}>예상치 못한 문제가 발생했습니다.{"\n"}홈으로 돌아갑니다.</Text>
      {__DEV__ && (
        <Text style={styles.debug}>{error.message}</Text>
      )}
      <TouchableOpacity style={styles.button} onPress={handleGoHome}>
        <Text style={styles.buttonText}>홈으로</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.retryButton} onPress={resetError}>
        <Text style={styles.retryText}>다시 시도</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0A0A1A",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 16,
  },
  emoji: {
    fontSize: 64,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FF5500",
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    color: "#AAAACC",
    textAlign: "center",
    lineHeight: 22,
  },
  debug: {
    fontSize: 11,
    color: "#FF6666",
    fontFamily: "monospace",
    textAlign: "center",
    marginTop: 8,
    padding: 12,
    backgroundColor: "#1A0A0A",
    borderRadius: 8,
    maxWidth: "100%",
  },
  button: {
    backgroundColor: "#FF5500",
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 10,
    marginTop: 8,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
  },
  retryButton: {
    paddingVertical: 10,
    paddingHorizontal: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#555577",
  },
  retryText: {
    color: "#AAAACC",
    fontSize: 15,
  },
});
