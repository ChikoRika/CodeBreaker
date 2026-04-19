import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, Easing, StyleSheet, Text, View } from "react-native";
import { useGame } from "@/context/GameContext";

const { width: W, height: H } = Dimensions.get("window");

const BORDER = 14;
const CORNER = 36;

// Sparkle burst at fever corners
function FeverCornerBurst({ pos, delay }: { pos: object; delay: number }) {
  const scale = useRef(new Animated.Value(0)).current;
  const op    = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.6, duration: 180, useNativeDriver: true, easing: Easing.out(Easing.quad) }),
        Animated.timing(op,   { toValue: 1,   duration: 120, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.2, duration: 350, useNativeDriver: true }),
        Animated.timing(op,   { toValue: 0,   duration: 300, useNativeDriver: true }),
      ]),
      Animated.delay(180),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.Text style={[feverStyles.burst, pos as any, { opacity: op, transform: [{ scale }] }]}>
      ✦
    </Animated.Text>
  );
}

export default function FeverEffect() {
  const { isFever } = useGame();

  const glowOp   = useRef(new Animated.Value(0)).current;
  const borderOp = useRef(new Animated.Value(0)).current;
  const pulseOp  = useRef(new Animated.Value(0)).current;
  const shiftX   = useRef(new Animated.Value(0)).current;
  const loopRef  = useRef<Animated.CompositeAnimation | null>(null);
  const loopRef2 = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isFever) {
      Animated.timing(glowOp, { toValue: 1, duration: 180, useNativeDriver: true }).start();

      // Fast border flicker
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(borderOp, { toValue: 1,    duration: 70,  useNativeDriver: true }),
          Animated.timing(borderOp, { toValue: 0.35, duration: 70,  useNativeDriver: true }),
          Animated.timing(borderOp, { toValue: 0.85, duration: 55,  useNativeDriver: true }),
          Animated.timing(borderOp, { toValue: 0.2,  duration: 120, useNativeDriver: true }),
        ])
      );
      loopRef.current.start();

      // Horizontal chromatic aberration pulse
      loopRef2.current = Animated.loop(
        Animated.sequence([
          Animated.timing(shiftX, { toValue: 3,  duration: 80,  useNativeDriver: true }),
          Animated.timing(shiftX, { toValue: -3, duration: 80,  useNativeDriver: true }),
          Animated.timing(shiftX, { toValue: 0,  duration: 60,  useNativeDriver: true }),
          Animated.delay(220),
        ])
      );
      loopRef2.current.start();

      // Center pulse ring
      Animated.loop(Animated.sequence([
        Animated.timing(pulseOp, { toValue: 0.18, duration: 200, useNativeDriver: true }),
        Animated.timing(pulseOp, { toValue: 0,    duration: 400, useNativeDriver: true }),
      ])).start();

    } else {
      loopRef.current?.stop();
      loopRef2.current?.stop();
      Animated.timing(glowOp,   { toValue: 0, duration: 300, useNativeDriver: true }).start();
      Animated.timing(borderOp, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      Animated.timing(pulseOp,  { toValue: 0, duration: 200, useNativeDriver: true }).start();
      shiftX.setValue(0);
    }
    return () => { loopRef.current?.stop(); loopRef2.current?.stop(); };
  }, [isFever]);

  if (!isFever) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Orange screen tint */}
      <Animated.View style={[feverStyles.tint, { opacity: glowOp }]} />

      {/* Chromatic-shift red layer */}
      <Animated.View style={[feverStyles.chromaR, { opacity: Animated.multiply(glowOp, 0.18), transform: [{ translateX: shiftX }] }]} />
      {/* Chromatic-shift blue layer */}
      <Animated.View style={[feverStyles.chromaB, { opacity: Animated.multiply(glowOp, 0.18), transform: [{ translateX: Animated.multiply(shiftX, -1) }] }]} />

      {/* Pulsing center vignette */}
      <Animated.View style={[feverStyles.centerPulse, { opacity: pulseOp }]} />

      {/* Top / bottom / left / right borders — strobe */}
      <Animated.View style={[feverStyles.borderTop,    { opacity: borderOp }]} />
      <Animated.View style={[feverStyles.borderBottom, { opacity: borderOp }]} />
      <Animated.View style={[feverStyles.borderLeft,   { opacity: borderOp }]} />
      <Animated.View style={[feverStyles.borderRight,  { opacity: borderOp }]} />

      {/* Gold corner flares */}
      <Animated.View style={[feverStyles.cornerTL, { opacity: borderOp }]} />
      <Animated.View style={[feverStyles.cornerTR, { opacity: borderOp }]} />
      <Animated.View style={[feverStyles.cornerBL, { opacity: borderOp }]} />
      <Animated.View style={[feverStyles.cornerBR, { opacity: borderOp }]} />

      {/* Animated sparkle stars at corners */}
      <FeverCornerBurst pos={{ top: 8, left: 8 }}   delay={0}   />
      <FeverCornerBurst pos={{ top: 8, right: 8 }}  delay={200} />
      <FeverCornerBurst pos={{ bottom: 8, left: 8 }} delay={400} />
      <FeverCornerBurst pos={{ bottom: 8, right: 8 }} delay={600} />

      {/* FEVER text stamp */}
      <Animated.Text style={[feverStyles.feverWord, { opacity: glowOp }]}>
        FEVER!
      </Animated.Text>
    </View>
  );
}

const feverStyles = StyleSheet.create({
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,100,0,0.07)",
  },
  chromaR: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,0,0,0.04)",
  },
  chromaB: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,100,255,0.04)",
  },
  centerPulse: {
    position: "absolute",
    top: H * 0.3, left: W * 0.25,
    width: W * 0.5, height: H * 0.2,
    borderRadius: W * 0.25,
    backgroundColor: "#FF8800",
  },
  borderTop: {
    position: "absolute", top: 0, left: 0, right: 0,
    height: BORDER, backgroundColor: "#FF8800",
    shadowColor: "#FF8800", shadowRadius: 10, shadowOpacity: 1,
  },
  borderBottom: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    height: BORDER, backgroundColor: "#FF8800",
    shadowColor: "#FF8800", shadowRadius: 10, shadowOpacity: 1,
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
    shadowColor: "#FFCC00", shadowRadius: 12, shadowOpacity: 1,
  },
  cornerTR: {
    position: "absolute", top: 0, right: 0,
    width: CORNER, height: CORNER, borderRadius: 4,
    backgroundColor: "#FFCC00",
    shadowColor: "#FFCC00", shadowRadius: 12, shadowOpacity: 1,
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
  burst: {
    position: "absolute",
    fontSize: 22,
    color: "#FFDD00",
    fontWeight: "900",
    zIndex: 10,
  },
  feverWord: {
    position: "absolute",
    top: "30%",
    alignSelf: "center",
    left: 0, right: 0,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "900",
    color: "#FF8800",
    letterSpacing: 6,
    opacity: 0.18,
  },
});
