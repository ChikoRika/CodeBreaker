import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Platform, StyleSheet, Text, View } from "react-native";
import { useGame, Element } from "@/context/GameContext";
import { playAllyAttack, playBossAttack } from "@/utils/SoundManager";

const { width: W, height: H } = Dimensions.get("window");

const ELEMENT_COLORS: Record<Element, string> = {
  fire:  "#FF5500",
  water: "#00BBFF",
  heal:  "#00DD55",
  light: "#FFD700",
  wind:  "#CC44FF",
  dark:  "#7B00FF",
};

const ELEMENTS: Element[] = ["fire", "water", "heal", "light", "wind", "dark"];
const PARTICLES_PER_EL = 8;  // Increased for more Crash Fever-style density
const PARTICLE_SIZES   = [14, 9, 12, 7, 11, 8, 13, 6];

// Approximate screen positions (fractions)
const BOSS_HIT_X  = W * 0.50;
const BOSS_HIT_Y  = H * 0.22;
const ALLY_HIT_X  = [W * 0.17, W * 0.50, W * 0.83];
const ALLY_HIT_Y  = H * 0.43;

const DMGTEXT_POOL = 6;

// ─── Damage text item (reads from pool slot at render time) ──────────────────

function DmgTextItem({ slot }: {
  slot: {
    y: Animated.Value; op: Animated.Value;
    posX: { current: number }; posY: { current: number };
    value: { current: string }; isCrit: { current: boolean };
  };
}) {
  const crit = slot.isCrit.current;
  return (
    <Animated.View
      style={{
        position:  "absolute",
        left:      slot.posX.current - 40,
        top:       slot.posY.current - 20,
        width:     80,
        alignItems: "center",
        transform: [{ translateY: slot.y }],
        opacity:   slot.op,
      }}
      pointerEvents="none"
    >
      <Text style={{
        color:      crit ? "#FFD700" : "#FFFFFF",
        fontSize:   crit ? 28 : 20,
        fontWeight: "900",
        textShadowColor:  "rgba(0,0,0,0.9)",
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 5,
      }}>
        -{slot.value.current}
      </Text>
      {crit && (
        <Text style={{
          color: "#FF4400", fontSize: 10, fontWeight: "900", marginTop: -4,
          textShadowColor: "rgba(0,0,0,0.7)",
          textShadowOffset: { width: 1, height: 1 },
          textShadowRadius: 3,
        }}>
          CRITICAL!
        </Text>
      )}
    </Animated.View>
  );
}

// ─── CombatEffectsOverlay ─────────────────────────────────────────────────────

export default function CombatEffectsOverlay() {
  const { combatHits } = useGame();
  const [renderTick, setRenderTick] = useState(0);
  const forceUpdate = useCallback(() => setRenderTick((t) => t + 1), []);

  // ── Particle pool ──────────────────────────────────────────────────────────
  const particles = useRef(
    ELEMENTS.flatMap((element, ei) =>
      Array.from({ length: PARTICLES_PER_EL }, (_, pi) => ({
        x:    new Animated.Value(W * 0.5),
        y:    new Animated.Value(H * 0.3),
        op:   new Animated.Value(0),
        sc:   new Animated.Value(1),
        element,
        color: ELEMENT_COLORS[element],
        size:  PARTICLE_SIZES[pi],
        free:  true,
      }))
    )
  ).current;

  const launchParticles = useCallback((
    tx: number, ty: number, element: Element, count: number
  ) => {
    let launched = 0;
    for (const p of particles) {
      if (!p.free || p.element !== element) continue;
      if (launched >= count) break;
      p.free = false;

      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 140;
      const destX = tx + Math.cos(angle) * speed;
      const destY = ty + Math.sin(angle) * speed - 35;

      p.x.setValue(tx - p.size / 2);
      p.y.setValue(ty - p.size / 2);
      p.op.setValue(1);
      p.sc.setValue(1);

      Animated.parallel([
        Animated.timing(p.x,  { toValue: destX, duration: 700, useNativeDriver: true }),
        Animated.timing(p.y,  { toValue: destY, duration: 700, useNativeDriver: true }),
        Animated.timing(p.sc, { toValue: 0.15,  duration: 700, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(p.op, { toValue: 1,   duration: 60,  useNativeDriver: true }),
          Animated.timing(p.op, { toValue: 0,   duration: 580, useNativeDriver: true }),
        ]),
      ]).start(() => { p.free = true; });

      launched++;
    }
  }, [particles]);

  // ── Damage text pool ───────────────────────────────────────────────────────
  const dmgPool = useRef(
    Array.from({ length: DMGTEXT_POOL }, () => ({
      y:     new Animated.Value(0),
      op:    new Animated.Value(0),
      posX:  { current: 0 as number },
      posY:  { current: 0 as number },
      value: { current: "" as string },
      isCrit: { current: false as boolean },
      free:  true,
    }))
  ).current;

  const launchDmgText = useCallback((
    x: number, y: number, damage: number, isCrit: boolean
  ) => {
    const slot = dmgPool.find((s) => s.free);
    if (!slot) return;
    slot.free      = false;
    slot.posX.current  = x;
    slot.posY.current  = y;
    slot.value.current = damage.toLocaleString();
    slot.isCrit.current = isCrit;
    slot.y.setValue(0);
    slot.op.setValue(1);
    forceUpdate();
    Animated.parallel([
      Animated.timing(slot.y, { toValue: -100, duration: 1100, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(slot.op, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
    ]).start(() => { slot.free = true; });
  }, [dmgPool, forceUpdate]);

  // ── Hit stop flash ─────────────────────────────────────────────────────────
  const hitFlash = useRef(new Animated.Value(0)).current;
  const triggerHitStop = useCallback((strong: boolean) => {
    hitFlash.setValue(strong ? 0.55 : 0.30);
    Animated.timing(hitFlash, {
      toValue: 0, duration: strong ? 130 : 65, useNativeDriver: true,
    }).start();
  }, [hitFlash]);

  // ── Color inversion flash (strong hits) ───────────────────────────────────
  const invertOp = useRef(new Animated.Value(0)).current;
  const triggerInvert = useCallback(() => {
    invertOp.setValue(0.7);
    Animated.timing(invertOp, { toValue: 0, duration: 160, useNativeDriver: true }).start();
  }, [invertOp]);

  // ── Element-colored edge vignette (Crash Fever-style) ─────────────────────
  const [edgeColor, setEdgeColor] = useState("#FF5500");
  const edgeOp      = useRef(new Animated.Value(0)).current;
  const edgeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const triggerEdgeFlash = useCallback((element: Element, strong: boolean) => {
    setEdgeColor(ELEMENT_COLORS[element]);
    edgeAnimRef.current?.stop();
    edgeAnimRef.current = Animated.sequence([
      Animated.timing(edgeOp, { toValue: strong ? 0.55 : 0.32, duration: 60,  useNativeDriver: true }),
      Animated.timing(edgeOp, { toValue: 0,                    duration: 350, useNativeDriver: true }),
    ]);
    edgeAnimRef.current.start();
  }, [edgeOp]);

  // ── Impact rings pool (Crash Fever concentric rings) ─────────────────────
  const RING_POOL = 9;
  const rings = useRef(
    Array.from({ length: RING_POOL }, (_, i) => ({
      scale: new Animated.Value(0),
      op:    new Animated.Value(0),
      posX:  { current: W * 0.5 as number },
      posY:  { current: H * 0.2 as number },
      color: { current: "#FF5500" as string },
      size:  { current: 30 + (i % 3) * 22 as number },
      free:  true,
    }))
  ).current;

  const launchRing = useCallback((tx: number, ty: number, color: string, strong: boolean) => {
    const count = strong ? 3 : 2;
    let launched = 0;
    for (const r of rings) {
      if (!r.free || launched >= count) continue;
      r.free = false;
      r.posX.current  = tx;
      r.posY.current  = ty;
      r.color.current = color;
      r.size.current  = 28 + launched * 22;
      r.scale.setValue(0.2);
      r.op.setValue(strong ? 0.85 : 0.7);
      const dur = 380 + launched * 60;
      Animated.parallel([
        Animated.timing(r.scale, { toValue: 1 + launched * 0.5, duration: dur, useNativeDriver: true }),
        Animated.timing(r.op,    { toValue: 0,                  duration: dur, useNativeDriver: true }),
      ]).start(() => { r.free = true; });
      launched++;
    }
    if (launched > 0) forceUpdate();
  }, [rings, forceUpdate]);

  // ── Watch combatHits — process ALL new hits, not just the latest ──────────
  const processedIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!combatHits.length) return;

    const newHits = combatHits.filter((h) => !processedIds.current.has(h.id));
    if (!newHits.length) return;

    newHits.forEach((hit, batchIdx) => {
      processedIds.current.add(hit.id);
      // Stagger simultaneous hits slightly so particles don't overlap exactly
      const delay = batchIdx * 40;

      setTimeout(() => {
        const hitX = hit.targetType === "boss"
          ? BOSS_HIT_X
          : ALLY_HIT_X[hit.allyIdx ?? 0];
        const hitY = hit.targetType === "boss"
          ? BOSS_HIT_Y
          : ALLY_HIT_Y;

        const isCrit = hit.damage > 6000;
        const pCount = hit.strong ? 9 : isCrit ? 6 : 4;

        const color = hit.targetType === "boss"
          ? ELEMENT_COLORS[hit.element]
          : "#FF2222";

        triggerHitStop(hit.strong ?? false);
        if (hit.strong) setTimeout(triggerInvert, 30);
        triggerEdgeFlash(hit.element, hit.strong ?? false);

        if (hit.targetType === "boss") {
          playAllyAttack(hit.element);
        } else {
          playBossAttack();
        }

        setTimeout(() => {
          launchParticles(hitX, hitY, hit.element, pCount);
          launchDmgText(hitX, hitY, hit.damage, isCrit);
          launchRing(hitX, hitY, color, hit.strong ?? false);
        }, 55);
      }, delay);
    });

    // Cleanup old processed IDs to prevent memory leak
    if (processedIds.current.size > 200) {
      const arr = [...processedIds.current];
      arr.slice(0, 100).forEach((id) => processedIds.current.delete(id));
    }
  }, [combatHits]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">

      {/* Pixel particles (pool) */}
      {particles.map((p, i) => (
        <Animated.View
          key={`p${i}`}
          style={{
            position:      "absolute",
            left:          0, top: 0,
            width:         p.size, height: p.size,
            borderRadius:  Math.round(p.size * 0.25),
            backgroundColor: p.color,
            transform: [
              { translateX: p.x },
              { translateY: p.y },
              { scale:      p.sc },
            ],
            opacity: p.op,
          }}
        />
      ))}

      {/* Damage text (pool) */}
      {dmgPool.map((slot, i) => (
        <DmgTextItem key={`d${i}`} slot={slot} />
      ))}

      {/* Hit stop white flash */}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.flashLayer, { opacity: hitFlash }]}
        pointerEvents="none"
      />

      {/* Color inversion layer (strong attacks) — difference blend on web */}
      <Animated.View
        style={[StyleSheet.absoluteFill, {
          backgroundColor: "#FFFFFF",
          mixBlendMode: "difference",
          opacity: invertOp,
        } as any]}
        pointerEvents="none"
      />

      {/* Crash Fever-style element edge vignette — matches attacking element color */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: edgeOp }]}
      >
        {/* Top edge */}
        <Animated.View style={{
          position: "absolute", top: 0, left: 0, right: 0, height: H * 0.22,
          backgroundColor: edgeColor,
          opacity: 0.6,
          ...(Platform.OS === "web" ? {
            background: `linear-gradient(to bottom, ${edgeColor}99 0%, transparent 100%)`,
          } : {}),
        } as any} />
        {/* Bottom edge */}
        <Animated.View style={{
          position: "absolute", bottom: 0, left: 0, right: 0, height: H * 0.22,
          backgroundColor: edgeColor,
          opacity: 0.6,
          ...(Platform.OS === "web" ? {
            background: `linear-gradient(to top, ${edgeColor}99 0%, transparent 100%)`,
          } : {}),
        } as any} />
        {/* Left edge */}
        <Animated.View style={{
          position: "absolute", top: 0, left: 0, bottom: 0, width: W * 0.15,
          backgroundColor: edgeColor,
          opacity: 0.5,
          ...(Platform.OS === "web" ? {
            background: `linear-gradient(to right, ${edgeColor}99 0%, transparent 100%)`,
          } : {}),
        } as any} />
        {/* Right edge */}
        <Animated.View style={{
          position: "absolute", top: 0, right: 0, bottom: 0, width: W * 0.15,
          backgroundColor: edgeColor,
          opacity: 0.5,
          ...(Platform.OS === "web" ? {
            background: `linear-gradient(to left, ${edgeColor}99 0%, transparent 100%)`,
          } : {}),
        } as any} />
      </Animated.View>

      {/* Crash Fever concentric impact rings */}
      {rings.map((r, i) => (
        <Animated.View
          key={`ring${i}`}
          pointerEvents="none"
          style={{
            position:      "absolute",
            left:          r.posX.current - r.size.current,
            top:           r.posY.current - r.size.current,
            width:         r.size.current * 2,
            height:        r.size.current * 2,
            borderRadius:  r.size.current,
            borderWidth:   3,
            borderColor:   r.color.current,
            backgroundColor: "transparent",
            transform:     [{ scale: r.scale }],
            opacity:       r.op,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flashLayer: {
    backgroundColor: "#FFFFFF",
  },
});
