import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useGame } from "@/context/GameContext";

const BORDER = 12;

export default function FeverEffect() {
  const { isFever } = useGame();

  const glowOpacity  = useRef(new Animated.Value(0)).current;
  const borderOp     = useRef(new Animated.Value(0)).current;
  const loopRef      = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isFever) {
      Animated.timing(glowOpacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();

      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(borderOp, { toValue: 1,    duration: 90,  useNativeDriver: true }),
          Animated.timing(borderOp, { toValue: 0.25, duration: 90,  useNativeDriver: true }),
        ])
      );
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      Animated.timing(glowOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      Animated.timing(borderOp,   { toValue: 0, duration: 300, useNativeDriver: true }).start();
    }
    return () => loopRef.current?.stop();
  }, [isFever]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.tint, { opacity: glowOpacity }]} />

      <Animated.View style={[styles.borderTop,    { opacity: borderOp }]} />
      <Animated.View style={[styles.borderBottom, { opacity: borderOp }]} />
      <Animated.View style={[styles.borderLeft,   { opacity: borderOp }]} />
      <Animated.View style={[styles.borderRight,  { opacity: borderOp }]} />

      <Animated.View style={[styles.cornerTL, { opacity: borderOp }]} />
      <Animated.View style={[styles.cornerTR, { opacity: borderOp }]} />
      <Animated.View style={[styles.cornerBL, { opacity: borderOp }]} />
      <Animated.View style={[styles.cornerBR, { opacity: borderOp }]} />
    </View>
  );
}

const CORNER = 32;

const styles = StyleSheet.create({
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,100,0,0.05)",
  },
  borderTop: {
    position: "absolute", top: 0, left: 0, right: 0,
    height: BORDER, backgroundColor: "#FF8800",
  },
  borderBottom: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    height: BORDER, backgroundColor: "#FF8800",
  },
  borderLeft: {
    position: "absolute", top: 0, bottom: 0, left: 0,
    width: BORDER, backgroundColor: "#FF8800",
  },
  borderRight: {
    position: "absolute", top: 0, bottom: 0, right: 0,
    width: BORDER, backgroundColor: "#FF8800",
  },
  cornerTL: {
    position: "absolute", top: 0, left: 0,
    width: CORNER, height: CORNER, borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  cornerTR: {
    position: "absolute", top: 0, right: 0,
    width: CORNER, height: CORNER, borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  cornerBL: {
    position: "absolute", bottom: 0, left: 0,
    width: CORNER, height: CORNER, borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
  cornerBR: {
    position: "absolute", bottom: 0, right: 0,
    width: CORNER, height: CORNER, borderRadius: 4,
    backgroundColor: "#FFCC00",
  },
});
