import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, StyleSheet, Text, View } from "react-native";
import { useGame } from "@/context/GameContext";

const { width: W, height: H } = Dimensions.get("window");
const BORDER = 6;

export default function FeverEffect() {
  const { isFever, feverTurnsLeft } = useGame();

  const glowOpacity = useRef(new Animated.Value(0)).current;
  const borderOpacity = useRef(new Animated.Value(0)).current;
  const textScale = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isFever) {
      // Pop-in animation
      Animated.spring(textScale, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 10 }).start();
      Animated.timing(glowOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();

      // Pulsing border loop
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(borderOpacity, { toValue: 1,   duration: 350, useNativeDriver: true }),
          Animated.timing(borderOpacity, { toValue: 0.3, duration: 350, useNativeDriver: true }),
        ])
      );
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      Animated.timing(glowOpacity,   { toValue: 0, duration: 400, useNativeDriver: true }).start();
      Animated.timing(borderOpacity, { toValue: 0, duration: 400, useNativeDriver: true }).start();
      Animated.timing(textScale,     { toValue: 0, duration: 200, useNativeDriver: true }).start();
    }
    return () => loopRef.current?.stop();
  }, [isFever]);

  // Always render when fever is active; let animations handle visibility

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Warm orange screen tint */}
      <Animated.View style={[styles.tint, { opacity: glowOpacity }]} />

      {/* Glowing border - top */}
      <Animated.View style={[styles.borderTop,    { opacity: borderOpacity }]} />
      <Animated.View style={[styles.borderBottom, { opacity: borderOpacity }]} />
      <Animated.View style={[styles.borderLeft,   { opacity: borderOpacity }]} />
      <Animated.View style={[styles.borderRight,  { opacity: borderOpacity }]} />

      {/* Animated corner accents */}
      <Animated.View style={[styles.cornerTL, { opacity: borderOpacity }]} />
      <Animated.View style={[styles.cornerTR, { opacity: borderOpacity }]} />
      <Animated.View style={[styles.cornerBL, { opacity: borderOpacity }]} />
      <Animated.View style={[styles.cornerBR, { opacity: borderOpacity }]} />

      {/* FEVER text badge */}
      <Animated.View style={[styles.feverBadge, { transform: [{ scale: textScale }], opacity: glowOpacity }]}>
        <Text style={styles.feverEmoji}>🔥</Text>
        <Text style={styles.feverText}>FEVER!</Text>
        <Text style={styles.feverSub}>{feverTurnsLeft} turns</Text>
      </Animated.View>
    </View>
  );
}

const CORNER = 28;

const styles = StyleSheet.create({
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,100,0,0.06)",
  },
  borderTop: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    height: BORDER,
    backgroundColor: "#FF8800",
  },
  borderBottom: {
    position: "absolute",
    bottom: 0, left: 0, right: 0,
    height: BORDER,
    backgroundColor: "#FF8800",
  },
  borderLeft: {
    position: "absolute",
    top: 0, bottom: 0, left: 0,
    width: BORDER,
    backgroundColor: "#FF8800",
  },
  borderRight: {
    position: "absolute",
    top: 0, bottom: 0, right: 0,
    width: BORDER,
    backgroundColor: "#FF8800",
  },
  cornerTL: {
    position: "absolute",
    top: 0, left: 0,
    width: CORNER, height: CORNER,
    borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  cornerTR: {
    position: "absolute",
    top: 0, right: 0,
    width: CORNER, height: CORNER,
    borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  cornerBL: {
    position: "absolute",
    bottom: 0, left: 0,
    width: CORNER, height: CORNER,
    borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  cornerBR: {
    position: "absolute",
    bottom: 0, right: 0,
    width: CORNER, height: CORNER,
    borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  feverBadge: {
    position: "absolute",
    top: "42%",
    alignSelf: "center",
    alignItems: "center",
    backgroundColor: "rgba(20,10,0,0.82)",
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderWidth: 2.5,
    borderColor: "#FF8800",
  },
  feverEmoji: {
    fontSize: 32,
    marginBottom: 2,
  },
  feverText: {
    color: "#FF8800",
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 4,
  },
  feverSub: {
    color: "#FFCC00",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
});
