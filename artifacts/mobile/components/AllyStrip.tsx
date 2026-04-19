import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useGame, Element, ALLY_DEFS, ALLY_SKILLS, STROKES_PER_TURN, SkillDef } from "@/context/GameContext";

const CHAR_IMAGES = [
  require("../assets/images/akane.jpg"),
  require("../assets/images/miyu.jpg"),
  require("../assets/images/shizuka.jpg"),
] as const;

const PORTRAIT_W  = 76;
const PORTRAIT_H  = 84;
const CORNER_SIZE = 9;

// ─── Water-fill skill gauge overlay ───────────────────────────────────────────

function WaterFill({ gauge, color }: { gauge: number; color: string }) {
  const fillAnim = useRef(new Animated.Value(0)).current;
  const waveX    = useRef(new Animated.Value(0)).current;
  const glowOp   = useRef(new Animated.Value(0)).current;
  const prevGauge = useRef(0);

  useEffect(() => {
    Animated.timing(fillAnim, {
      toValue: gauge / 100,
      duration: 700,
      useNativeDriver: false,
      easing: Easing.out(Easing.cubic),
    }).start();

    // Flash glow when gauge increases
    if (gauge > prevGauge.current) {
      Animated.sequence([
        Animated.timing(glowOp, { toValue: 0.45, duration: 150, useNativeDriver: true }),
        Animated.timing(glowOp, { toValue: 0,    duration: 400, useNativeDriver: true }),
      ]).start();
    }
    prevGauge.current = gauge;
  }, [gauge]);

  // Continuous wave scroll
  useEffect(() => {
    Animated.loop(
      Animated.timing(waveX, { toValue: 1, duration: 1600, useNativeDriver: true, easing: Easing.linear })
    ).start();
    return () => waveX.stopAnimation();
  }, []);

  const fillH  = fillAnim.interpolate({ inputRange: [0, 1], outputRange: [0, PORTRAIT_H] });
  const waveT  = waveX.interpolate({ inputRange: [0, 1], outputRange: [-PORTRAIT_W, 0] });
  const full   = gauge >= 100;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Water body */}
      <Animated.View style={[wfStyles.water, {
        height: fillH,
        backgroundColor: full ? `${color}70` : `${color}44`,
      }]}>
        {/* Wave strip at the top */}
        <Animated.View style={[wfStyles.waveStrip, {
          backgroundColor: `${color}88`,
          transform: [{ translateX: waveT }],
        }]} />
        {/* Secondary wave for depth */}
        <Animated.View style={[wfStyles.waveStrip, wfStyles.waveLag, {
          backgroundColor: `${color}50`,
          transform: [{ translateX: waveX.interpolate({ inputRange: [0, 1], outputRange: [0, PORTRAIT_W] }) }],
        }]} />
      </Animated.View>

      {/* Gain flash overlay */}
      <Animated.View style={[StyleSheet.absoluteFill, {
        backgroundColor: color, opacity: glowOp,
        borderRadius: 8,
      }]} />

      {/* "READY" badge when full */}
      {full && (
        <View style={[wfStyles.readyBadge, { backgroundColor: color }]}>
          <Text style={wfStyles.readyTxt}>READY</Text>
        </View>
      )}
    </View>
  );
}

const wfStyles = StyleSheet.create({
  water: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    borderBottomLeftRadius: 8, borderBottomRightRadius: 8,
    overflow: "hidden",
  },
  waveStrip: {
    position: "absolute",
    top: -5,
    width: PORTRAIT_W * 2.5,
    height: 10,
    borderRadius: 5,
  },
  waveLag: { top: -3 },
  readyBadge: {
    position: "absolute", bottom: 4, left: "10%", right: "10%",
    borderRadius: 5, paddingVertical: 2, alignItems: "center",
  },
  readyTxt: { fontSize: 9, fontWeight: "900", color: "#FFF", letterSpacing: 1 },
});

// ─── Neon border ──────────────────────────────────────────────────────────────

function NeonBorder({ color }: { color: string }) {
  const topOp    = useRef(new Animated.Value(0.3)).current;
  const rightOp  = useRef(new Animated.Value(0.3)).current;
  const bottomOp = useRef(new Animated.Value(0.3)).current;
  const leftOp   = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const DUR   = 150;
    const PAUSE = 500;
    const makePulse = (v: Animated.Value, delay: number) =>
      Animated.loop(Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1,   duration: DUR,   useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.3, duration: DUR,   useNativeDriver: true }),
        Animated.delay(PAUSE),
      ]));
    const anims = [
      makePulse(topOp, 0), makePulse(rightOp, 200),
      makePulse(bottomOp, 400), makePulse(leftOp, 600),
    ];
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, []);

  return (
    <>
      <Animated.View style={[styles.neonSide, styles.neonTop,    { backgroundColor: color, opacity: topOp,    width: "100%", height: 6 }]} />
      <Animated.View style={[styles.neonSide, styles.neonRight,  { backgroundColor: color, opacity: rightOp,  height: "100%", width: 6 }]} />
      <Animated.View style={[styles.neonSide, styles.neonBottom, { backgroundColor: color, opacity: bottomOp, width: "100%", height: 6 }]} />
      <Animated.View style={[styles.neonSide, styles.neonLeft,   { backgroundColor: color, opacity: leftOp,   height: "100%", width: 6 }]} />
    </>
  );
}

// ─── Sparkle stars ────────────────────────────────────────────────────────────

function SparkStar({ pos, color, delay }: { pos: any; color: string; delay: number }) {
  const scale = useRef(new Animated.Value(0)).current;
  const op    = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.3, duration: 250, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 1,   duration: 180, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.1, duration: 400, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 0,   duration: 400, useNativeDriver: true }),
      ]),
      Animated.delay(250),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[styles.sparkStar, pos, { opacity: op, transform: [{ scale }] }]}>
      <Text style={[styles.sparkStarText, { color }]}>✦</Text>
    </Animated.View>
  );
}

function Sparkles({ color }: { color: string }) {
  const positions = [
    { top: -10, left: 2 }, { top: -10, right: 2 },
    { top: -10, left: "50%" as any },
    { bottom: -8, left: 4 }, { bottom: -8, right: 4 },
    { bottom: -8, left: "40%" as any },
  ];
  return (
    <>
      {positions.map((pos, i) => (
        <SparkStar key={i} pos={pos} color={color} delay={i * 130} />
      ))}
    </>
  );
}

// ─── Outer glow ring ──────────────────────────────────────────────────────────

function OuterGlow({ color }: { color: string }) {
  const anim = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue: 1,   duration: 400, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.4, duration: 400, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[styles.outerGlow, {
      borderColor: color,
      opacity: anim,
      shadowColor: color,
    } as any]} />
  );
}

// ─── Traffic Light — remaining strokes ────────────────────────────────────────

function TrafficLight({ remaining }: { remaining: number }) {
  return (
    <View style={styles.trafficLight}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[
            styles.trafficDot,
            { backgroundColor: i < remaining ? "#22C55E" : "#334155" },
          ]}
        />
      ))}
    </View>
  );
}

// ─── Skill Info Modal ─────────────────────────────────────────────────────────

function SkillInfoModal({
  visible, allyId, allyIdx, skillReady, onClose,
}: {
  visible: boolean;
  allyId: string;
  allyIdx: number;
  skillReady: boolean;
  onClose: () => void;
}) {
  const { useAllySkill } = useGame();
  const skills = ALLY_SKILLS[allyId] ?? [];

  const typeLabel: Record<string, string> = {
    active: "액티브", passive: "패시브", leader: "리더",
  };
  const typeBg: Record<string, string> = {
    active: "#6C3AED", passive: "#0369A1", leader: "#B45309",
  };

  const handleUse = (skill: SkillDef) => {
    useAllySkill(allyIdx, skill.id);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={smStyles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={smStyles.card} onPress={() => {}}>
          <View style={smStyles.header}>
            <Text style={smStyles.title}>⚔️ 스킬 정보</Text>
            <TouchableOpacity onPress={onClose} style={smStyles.closeBtn}>
              <Text style={smStyles.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>

          {skills.map((skill) => (
            <View key={skill.id} style={smStyles.skillRow}>
              <View style={smStyles.skillLeft}>
                <Text style={smStyles.skillIcon}>{skill.icon}</Text>
                <View style={[smStyles.typeBadge, { backgroundColor: typeBg[skill.type] }]}>
                  <Text style={smStyles.typeTxt}>{typeLabel[skill.type]}</Text>
                </View>
              </View>
              <View style={smStyles.skillCenter}>
                <Text style={smStyles.skillName}>{skill.name}</Text>
                <Text style={smStyles.skillDesc}>{skill.desc}</Text>
              </View>
              {skill.type === "active" ? (
                <TouchableOpacity
                  style={[smStyles.useBtn, !skillReady && smStyles.useBtnDisabled]}
                  onPress={() => skillReady && handleUse(skill)}
                  activeOpacity={skillReady ? 0.75 : 1}
                >
                  <Text style={[smStyles.useTxt, !skillReady && smStyles.useTxtDisabled]}>발동</Text>
                </TouchableOpacity>
              ) : (
                <View style={smStyles.passiveMark}>
                  <Text style={smStyles.passiveMarkTxt}>—</Text>
                </View>
              )}
            </View>
          ))}

          {!skillReady && (
            <Text style={smStyles.notReady}>스킬 게이지가 가득 차야 발동할 수 있습니다.</Text>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const smStyles = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 20 },
  card:       { width: "100%", maxWidth: 360, backgroundColor: "#FFF", borderRadius: 20, padding: 20, gap: 12 },
  header:     { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title:      { fontSize: 17, fontWeight: "900", color: "#1A1A3E" },
  closeBtn:   { width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  closeTxt:   { fontSize: 14, color: "#555", fontWeight: "700" },
  skillRow:   { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#F0F0F8" },
  skillLeft:  { alignItems: "center", gap: 4, width: 44 },
  skillIcon:  { fontSize: 22 },
  typeBadge:  { borderRadius: 6, paddingHorizontal: 4, paddingVertical: 2 },
  typeTxt:    { fontSize: 8, fontWeight: "800", color: "#FFF" },
  skillCenter:{ flex: 1 },
  skillName:  { fontSize: 13, fontWeight: "800", color: "#1A1A3E", marginBottom: 2 },
  skillDesc:  { fontSize: 10, color: "#556677", lineHeight: 14 },
  useBtn:     { backgroundColor: "#6C3AED", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  useBtnDisabled: { backgroundColor: "#CCCCDD" },
  useTxt:     { fontSize: 11, fontWeight: "900", color: "#FFF" },
  useTxtDisabled: { color: "#888" },
  passiveMark:{ width: 38, alignItems: "center" },
  passiveMarkTxt: { fontSize: 16, color: "#CCC" },
  notReady:   { fontSize: 10, color: "#EF4444", textAlign: "center", fontWeight: "600" },
});

// ─── Portrait card ────────────────────────────────────────────────────────────

function Portrait({
  ally, hp, isCurrentTurn, isAttacking, skillGauge, strokesRemaining, allyIdx,
}: {
  ally: typeof ALLY_DEFS[0];
  hp: number;
  isCurrentTurn: boolean;
  isAttacking: boolean;
  skillGauge: number;
  strokesRemaining: number;
  allyIdx: number;
}) {
  const maxHp      = ally.maxHp;
  const hpPct      = Math.max(0, Math.min(1, hp / maxHp));
  const hpAnim     = useRef(new Animated.Value(hpPct)).current;
  const scaleAnim  = useRef(new Animated.Value(1)).current;
  const glowAnim   = useRef(new Animated.Value(0)).current;
  const [showSkill, setShowSkill] = useState(false);

  useEffect(() => {
    Animated.timing(hpAnim, { toValue: hpPct, duration: 500, useNativeDriver: false }).start();
  }, [hpPct]);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isCurrentTurn ? 1.12 : 1,
      speed: 18, bounciness: 5, useNativeDriver: true,
    }).start();
  }, [isCurrentTurn]);

  useEffect(() => {
    if (isAttacking) {
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 60,  useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 500, useNativeDriver: false }),
      ]).start();
    }
  }, [isAttacking]);

  const isDead  = hp <= 0;
  const hpColor = hpPct > 0.5 ? "#22C55E" : hpPct > 0.25 ? "#F59E0B" : "#EF4444";
  const skillReady = skillGauge >= 100;

  return (
    <View style={styles.portraitGroup}>
      <Animated.View style={[styles.portraitWrap, { transform: [{ scale: scaleAnim }] }]}>
        {isCurrentTurn && <OuterGlow color={ally.borderColor} />}

        <TouchableOpacity activeOpacity={0.85} onPress={() => setShowSkill(true)}>
          <Animated.View style={[
            styles.portraitFrame,
            {
              borderColor: isCurrentTurn ? ally.borderColor : `${ally.borderColor}66`,
              borderWidth: isCurrentTurn ? 3.5 : 1.5,
              opacity: isDead ? 0.4 : 1,
              ...(isCurrentTurn ? {
                shadowColor: ally.borderColor,
                shadowRadius: 14,
                shadowOpacity: 0.9,
                elevation: 12,
              } : {}),
            },
          ]}>
            {/* White base background */}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF", borderRadius: 8 }]} />

            {/* Water-fill skill gauge — fills from bottom */}
            <WaterFill gauge={skillGauge} color={ally.borderColor} />

            {/* Corner decorations */}
            <View style={[styles.cornerTL, { borderTopColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
            <View style={[styles.cornerTR, { borderTopColor: ally.borderColor, borderRightColor: ally.borderColor }]} />
            <View style={[styles.cornerBL, { borderBottomColor: ally.borderColor, borderLeftColor: ally.borderColor }]} />
            <View style={[styles.cornerBR, { borderBottomColor: ally.borderColor, borderRightColor: ally.borderColor }]} />

            {isCurrentTurn && <NeonBorder color={ally.borderColor} />}

            {/* Character image */}
            <Image
              source={CHAR_IMAGES[ALLY_DEFS.indexOf(ally as any)]}
              style={styles.charImage}
              resizeMode="cover"
            />

            {/* Ally label badge */}
            <View style={[styles.labelBadge, { backgroundColor: ally.borderColor + "CC" }]}>
              <Text style={styles.labelBadgeText}>{ally.label}</Text>
            </View>

            {/* Attack flash overlay */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, {
                backgroundColor: ally.borderColor,
                opacity: glowAnim,
                borderRadius: 8,
              }]}
            />

            {isDead && (
              <View style={styles.deadX}>
                <Text style={styles.deadXText}>✕</Text>
              </View>
            )}
          </Animated.View>
        </TouchableOpacity>

        {/* HP bar */}
        <View style={[styles.hpBarWrap, { backgroundColor: "#D8DDEF" }]}>
          <Animated.View style={[styles.hpBarFill, {
            backgroundColor: hpColor,
            width: hpAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          }]} />
          <Text style={styles.hpNum}>{isDead ? "전사" : hp.toLocaleString()}</Text>
        </View>

        {isCurrentTurn && <Sparkles color={ally.borderColor} />}
      </Animated.View>

      {isCurrentTurn && <TrafficLight remaining={strokesRemaining} />}

      <SkillInfoModal
        visible={showSkill}
        allyId={ally.id}
        allyIdx={allyIdx}
        skillReady={skillReady}
        onClose={() => setShowSkill(false)}
      />
    </View>
  );
}

// ─── AllyStrip ────────────────────────────────────────────────────────────────

export default function AllyStrip({ attackingElement }: {
  attackingElement?: Element | null;
}) {
  const { allies, currentAllyIdx, combatHits, strokesThisTurn, allySkillGauges } = useGame();
  const allyFlashOp  = useRef(new Animated.Value(0)).current;
  const lastHitIdRef = useRef<string | null>(null);
  const animRef      = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastHitIdRef.current || latest.targetType !== "ally") return;
    lastHitIdRef.current = latest.id;
    const strength = latest.strong ? 0.55 : 0.38;
    animRef.current?.stop();
    animRef.current = Animated.sequence([
      Animated.timing(allyFlashOp, { toValue: strength, duration: 80,  useNativeDriver: true }),
      Animated.timing(allyFlashOp, { toValue: 0,        duration: 480, useNativeDriver: true }),
    ]);
    animRef.current.start();
  }, [combatHits]);

  const strokesRemaining = STROKES_PER_TURN - strokesThisTurn;

  return (
    <View style={styles.strip}>
      {ALLY_DEFS.map((def, i) => {
        const allyState = allies[i];
        return (
          <Portrait
            key={def.id}
            ally={def}
            hp={allyState?.hp ?? def.maxHp}
            isCurrentTurn={currentAllyIdx === i}
            isAttacking={attackingElement === def.element}
            skillGauge={allySkillGauges[i] ?? 0}
            strokesRemaining={strokesRemaining}
            allyIdx={i}
          />
        );
      })}
      {/* Ally hit flash overlay */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: "#FF2222", opacity: allyFlashOp }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    paddingVertical: 12,
    paddingHorizontal: 6,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
  },
  portraitGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  portraitWrap: {
    alignItems: "center",
    gap: 5,
    position: "relative",
  },
  outerGlow: {
    position: "absolute",
    top: -8, left: -8, right: -8, bottom: 5,
    borderRadius: 16,
    borderWidth: 3,
    zIndex: -1,
  },
  portraitFrame: {
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  neonSide: { position: "absolute" },
  neonTop:    { top: 0,    left: 0  },
  neonRight:  { right: 0,  top: 0   },
  neonBottom: { bottom: 0, left: 0  },
  neonLeft:   { left: 0,   top: 0   },
  charImage: {
    position: "absolute",
    top: 0, left: 0,
    width: PORTRAIT_W,
    height: PORTRAIT_H * 2.2,
  },
  labelBadge: {
    position: "absolute", top: 4, right: 4,
    borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1,
    zIndex: 10,
  },
  labelBadgeText: { fontSize: 9, fontWeight: "900", color: "#FFFFFF", letterSpacing: 0.3 },
  cornerTL: { position: "absolute", top: -1, left: -1,    width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderLeftWidth: 2.5, zIndex: 5 },
  cornerTR: { position: "absolute", top: -1, right: -1,   width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderRightWidth: 2.5, zIndex: 5 },
  cornerBL: { position: "absolute", bottom: -1, left: -1,  width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderLeftWidth: 2.5, zIndex: 5 },
  cornerBR: { position: "absolute", bottom: -1, right: -1, width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderRightWidth: 2.5, zIndex: 5 },
  deadX: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.65)",
    zIndex: 30,
  },
  deadXText: { color: "#EF4444", fontWeight: "900", fontSize: 28 },
  sparkStar: { position: "absolute", zIndex: 10 },
  sparkStarText: { fontSize: 17, fontWeight: "900" },
  hpBarWrap: {
    width: PORTRAIT_W,
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  hpBarFill: {
    position: "absolute",
    left: 0, top: 0, bottom: 0,
    borderRadius: 6,
  },
  hpNum: {
    fontSize: 7, fontWeight: "900", color: "#FFFFFF", zIndex: 1, letterSpacing: 0.3,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  trafficLight: {
    flexDirection: "column",
    gap: 4,
    alignItems: "center",
    paddingVertical: 4,
  },
  trafficDot: {
    width: 10, height: 10,
    borderRadius: 5,
    shadowColor: "#22C55E",
    shadowRadius: 4,
    shadowOpacity: 0.7,
    elevation: 2,
  },
});
