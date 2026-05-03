import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Circle, Rect } from "react-native-svg";
import { useGame, Element, ALLY_DEFS, SKILL_GAUGE_MAX } from "@/context/GameContext";

const { width: SW } = Dimensions.get("window"); // used as initial strip width estimate

const PORTRAIT_W  = 64;
const PORTRAIT_H  = 68;
const CORNER_SIZE = 8;

function AllyAvatar({ name, color }: { name: string; color: string }) {
  return (
    <View style={[styles.avatarWrap, { backgroundColor: color }]}>
      <Text style={styles.avatarText}>{name.slice(0, 2).toUpperCase()}</Text>
    </View>
  );
}

// ─── Pixel-art bright background for ally strip ───────────────────────────────

function PixelArtBg({ w, h }: { w: number; h: number }) {
  if (w <= 0 || h <= 0) return null;
  const TILE = 12;
  const COLORS = ["#FFD6E7", "#D6EEFF", "#D6FFE4", "#FFF3D6", "#E8D6FF", "#D6FFF3", "#FFE8D6", "#F0D6FF"];
  const cols = Math.ceil(w / TILE) + 1;
  const rows = Math.ceil(h / TILE) + 1;
  return (
    <Svg style={StyleSheet.absoluteFill as any} width={w} height={h}>
      {/* Light base squares */}
      {Array.from({ length: rows }, (_, ri) =>
        Array.from({ length: cols }, (_, ci) => {
          const colorIdx = (ri * 3 + ci * 2) % COLORS.length;
          return (
            <Rect
              key={`${ri}_${ci}`}
              x={ci * TILE} y={ri * TILE}
              width={TILE - 1} height={TILE - 1}
              fill={COLORS[colorIdx]}
              opacity={0.55}
              rx={2}
            />
          );
        })
      )}
      {/* Accent dots at grid intersections */}
      {Array.from({ length: rows }, (_, ri) =>
        Array.from({ length: cols }, (_, ci) => (
          <Circle
            key={`d_${ri}_${ci}`}
            cx={ci * TILE} cy={ri * TILE}
            r={1.5}
            fill="#FFFFFF"
            opacity={0.6}
          />
        ))
      )}
    </Svg>
  );
}

// ─── Water-fill skill gauge overlay (active skills only) ──────────────────────

function WaterFill({ gauge, color }: { gauge: number; color: string }) {
  const fillAnim  = useRef(new Animated.Value(0)).current;
  const waveX     = useRef(new Animated.Value(0)).current;
  const flashOp   = useRef(new Animated.Value(0)).current;
  const prevGauge = useRef(0);

  useEffect(() => {
    Animated.timing(fillAnim, {
      toValue: gauge / SKILL_GAUGE_MAX,
      duration: 600, useNativeDriver: false,
      easing: Easing.out(Easing.cubic),
    }).start();

    if (gauge > prevGauge.current) {
      Animated.sequence([
        Animated.timing(flashOp, { toValue: 0.5, duration: 120, useNativeDriver: true }),
        Animated.timing(flashOp, { toValue: 0,   duration: 350, useNativeDriver: true }),
      ]).start();
    }
    prevGauge.current = gauge;
  }, [gauge]);

  useEffect(() => {
    Animated.loop(
      Animated.timing(waveX, { toValue: 1, duration: 1800, useNativeDriver: true, easing: Easing.linear })
    ).start();
    return () => waveX.stopAnimation();
  }, []);

  const fillH = fillAnim.interpolate({ inputRange: [0, 1], outputRange: [0, PORTRAIT_H] });
  const waveT = waveX.interpolate({ inputRange: [0, 1], outputRange: [-PORTRAIT_W, 0] });
  const full  = gauge >= SKILL_GAUGE_MAX;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[wfStyles.water, {
        height: fillH,
        backgroundColor: full ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.55)",
      }]}>
        <Animated.View style={[wfStyles.waveStrip, {
          backgroundColor: "rgba(255,255,255,0.7)",
          transform: [{ translateX: waveT }],
        }]} />
        <Animated.View style={[wfStyles.waveStrip, wfStyles.waveLag, {
          backgroundColor: "rgba(255,255,255,0.4)",
          transform: [{ translateX: waveX.interpolate({ inputRange: [0, 1], outputRange: [0, PORTRAIT_W] }) }],
        }]} />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF", opacity: flashOp, borderRadius: 8 }]} />

      {full && (
        <View style={[wfStyles.readyBadge, { backgroundColor: color }]}>
          <Text style={wfStyles.readyTxt}>READY</Text>
        </View>
      )}
    </View>
  );
}

const wfStyles = StyleSheet.create({
  water:      { position: "absolute", left: 0, right: 0, bottom: 0, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, overflow: "hidden" },
  waveStrip:  { position: "absolute", top: -5, width: PORTRAIT_W * 2.5, height: 10, borderRadius: 5 },
  waveLag:    { top: -3 },
  readyBadge: { position: "absolute", bottom: 4, left: "10%", right: "10%", borderRadius: 5, paddingVertical: 2, alignItems: "center" },
  readyTxt:   { fontSize: 9, fontWeight: "900", color: "#FFF", letterSpacing: 1 },
});

// ─── Neon border ──────────────────────────────────────────────────────────────

function NeonBorder({ color }: { color: string }) {
  const topOp    = useRef(new Animated.Value(0.3)).current;
  const rightOp  = useRef(new Animated.Value(0.3)).current;
  const bottomOp = useRef(new Animated.Value(0.3)).current;
  const leftOp   = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const DUR   = 150, PAUSE = 500;
    const makePulse = (v: Animated.Value, delay: number) =>
      Animated.loop(Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1,   duration: DUR, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.3, duration: DUR, useNativeDriver: true }),
        Animated.delay(PAUSE),
      ]));
    const anims = [makePulse(topOp, 0), makePulse(rightOp, 200), makePulse(bottomOp, 400), makePulse(leftOp, 600)];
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

// ─── Skill Info Modal — simplified to 1 skill per ally ────────────────────────

function SkillInfoModal({
  visible, allyIdx, allyDef, skillReady, onClose,
}: {
  visible:    boolean;
  allyIdx:    number;
  allyDef:    typeof ALLY_DEFS[0];
  skillReady: boolean;
  onClose:    () => void;
}) {
  const { useAllySkill } = useGame();

  const typeLabel = allyDef.normalSkillTrigger === "Active" ? "일반 스킬(발동)" : "일반 스킬(패시브)";
  const typeBg    = allyDef.normalSkillTrigger === "Active" ? "#6C3AED" : "#0369A1";

  const handleUse = () => {
    if (allyDef.normalSkillTrigger === "Active" && skillReady) {
      onClose();
      setTimeout(() => useAllySkill(allyIdx), 80);
    } else if (allyDef.normalSkillTrigger !== "Active") {
      onClose();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={smStyles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={smStyles.card} onPress={() => {}}>
          <View style={smStyles.header}>
            <Text style={smStyles.title}>⚔️ {allyDef.name} 스킬</Text>
            <TouchableOpacity onPress={onClose} style={smStyles.closeBtn}>
              <Text style={smStyles.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Normal skill */}
          <View style={smStyles.skillRow}>
            <View style={smStyles.skillLeft}>
              <Text style={smStyles.skillIcon}>{allyDef.skillIcon}</Text>
              <View style={[smStyles.typeBadge, { backgroundColor: typeBg }]}>
                <Text style={smStyles.typeTxt}>{typeLabel}</Text>
              </View>
            </View>
            <View style={smStyles.skillCenter}>
              <Text style={smStyles.skillName}>{allyDef.normalSkillName}</Text>
              <Text style={smStyles.skillDesc}>{allyDef.normalSkillDesc}</Text>
            </View>
            {allyDef.normalSkillTrigger === "Active" ? (
              <TouchableOpacity
                style={[smStyles.useBtn, !skillReady && smStyles.useBtnDisabled]}
                onPress={handleUse}
                activeOpacity={skillReady ? 0.75 : 1}
              >
                <Text style={[smStyles.useTxt, !skillReady && smStyles.useTxtDisabled]}>발동</Text>
              </TouchableOpacity>
            ) : (
              <View style={smStyles.passiveMark}>
                <Text style={smStyles.passiveMarkTxt}>자동</Text>
              </View>
            )}
          </View>

          {/* Giant skill */}
          <View style={[smStyles.skillRow, smStyles.giantRow]}>
            <View style={smStyles.skillLeft}>
              <Text style={smStyles.skillIcon}>⭐</Text>
              <View style={[smStyles.typeBadge, { backgroundColor: "#B45309" }]}>
                <Text style={smStyles.typeTxt}>거대</Text>
              </View>
            </View>
            <View style={smStyles.skillCenter}>
              <Text style={smStyles.skillName}>{allyDef.bigSkillName}</Text>
              <Text style={smStyles.skillDesc}>{allyDef.bigSkillDesc}</Text>
              <Text style={smStyles.giantHint}>거대 블록 탭 시 자동 발동</Text>
            </View>
          </View>

          {allyDef.normalSkillTrigger === "Active" && !skillReady && (
            <Text style={smStyles.notReady}>스킬 게이지가 가득 차야 발동할 수 있습니다.</Text>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const smStyles = StyleSheet.create({
  overlay:      { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 20 },
  card:         { width: "100%", maxWidth: 360, backgroundColor: "#FFF", borderRadius: 20, padding: 20, gap: 12 },
  header:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title:        { fontSize: 17, fontWeight: "900", color: "#1A1A3E" },
  closeBtn:     { width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0F0F8", alignItems: "center", justifyContent: "center" },
  closeTxt:     { fontSize: 14, color: "#555", fontWeight: "700" },
  skillRow:     { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#F0F0F8" },
  giantRow:     { backgroundColor: "#FFFBEB", borderRadius: 10, paddingHorizontal: 8, borderWidth: 1, borderColor: "#FDE68A" },
  skillLeft:    { alignItems: "center", gap: 4, width: 44 },
  skillIcon:    { fontSize: 22 },
  typeBadge:    { borderRadius: 6, paddingHorizontal: 4, paddingVertical: 2 },
  typeTxt:      { fontSize: 8, fontWeight: "800", color: "#FFF" },
  skillCenter:  { flex: 1 },
  skillName:    { fontSize: 13, fontWeight: "800", color: "#1A1A3E", marginBottom: 2 },
  skillDesc:    { fontSize: 10, color: "#556677", lineHeight: 14 },
  giantHint:    { fontSize: 9, color: "#B45309", fontWeight: "700", marginTop: 2 },
  useBtn:       { backgroundColor: "#6C3AED", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  useBtnDisabled: { backgroundColor: "#CCCCDD" },
  useTxt:       { fontSize: 11, fontWeight: "900", color: "#FFF" },
  useTxtDisabled: { color: "#888" },
  passiveMark:  { width: 38, alignItems: "center" },
  passiveMarkTxt: { fontSize: 10, color: "#0369A1", fontWeight: "700" },
  notReady:     { fontSize: 10, color: "#EF4444", textAlign: "center", fontWeight: "600" },
});

// ─── Portrait card ────────────────────────────────────────────────────────────

function Portrait({
  ally, allyDef, hp, isCurrentTurn, isAttacking, skillGauge, allyIdx, turnsLeft, atkBuffActive, skillText, combatHits,
}: {
  ally:          typeof import("@/context/GameContext").ALLY_DEFS[0] & { hp: number };
  allyDef:       typeof ALLY_DEFS[0];
  hp:            number;
  isCurrentTurn: boolean;
  isAttacking:   boolean;
  skillGauge:    number;
  allyIdx:       number;
  turnsLeft:     number;
  atkBuffActive: boolean;
  skillText?:    string | null;
  combatHits:    Array<{ id: string; targetType: "boss" | "ally"; allyIdx?: number; damage: number; heal?: boolean }>;
}) {
  const maxHp      = allyDef.maxHp;
  const hpPct      = Math.max(0, Math.min(1, hp / maxHp));
  const hpAnim     = useRef(new Animated.Value(hpPct)).current;
  const scaleAnim  = useRef(new Animated.Value(1)).current;
  const glowAnim   = useRef(new Animated.Value(0)).current;
  const [showSkill, setShowSkill] = useState(false);
  const healSparkAnim = useRef(new Animated.Value(0)).current;
  const healTextAnim = useRef(new Animated.Value(0)).current;
  const [healText, setHealText] = useState<number | null>(null);
  const lastHealHitIdRef = useRef<string | null>(null);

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

  const isDead     = hp <= 0;
  const hpColor    = hpPct > 0.5 ? "#22C55E" : hpPct > 0.25 ? "#F59E0B" : "#EF4444";
  const skillReady = skillGauge >= SKILL_GAUGE_MAX;
  const isActive   = allyDef.normalSkillTrigger === "Active";
  const vGaugeAnim = useRef(new Animated.Value(skillGauge / SKILL_GAUGE_MAX)).current;

  useEffect(() => {
    Animated.timing(vGaugeAnim, {
      toValue: skillGauge / SKILL_GAUGE_MAX, duration: 400, useNativeDriver: false,
    }).start();
  }, [skillGauge]);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastHealHitIdRef.current) return;
    if (latest.targetType !== "ally" || latest.allyIdx !== allyIdx || !latest.heal) return;
    lastHealHitIdRef.current = latest.id;
    setHealText(latest.damage);
    healSparkAnim.setValue(0);
    healTextAnim.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(healSparkAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(healSparkAnim, { toValue: 0, duration: 450, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(healTextAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.delay(450),
        Animated.timing(healTextAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]),
    ]).start(() => setHealText(null));
  }, [combatHits, allyIdx, healSparkAnim, healTextAnim]);

  return (
    <View style={styles.portraitGroup}>
      <Animated.View style={[styles.portraitWrap, { transform: [{ scale: scaleAnim }] }]}>
        <TouchableOpacity activeOpacity={0.85} onPress={() => setShowSkill(true)}>
          <Animated.View style={[
            styles.portraitFrame,
            {
              borderColor: allyDef.borderColor,
              borderWidth: isCurrentTurn ? 4.5 : 2,
              opacity: isDead ? 0.4 : 1,
              ...(isCurrentTurn ? {
                shadowColor: allyDef.borderColor,
                shadowRadius: 16,
                shadowOpacity: 1.0,
                elevation: 14,
              } : {}),
            },
          ]}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF", borderRadius: 8 }]} />

            {/* Skill gauge fill — only for active skill allies */}
            {isActive && <WaterFill gauge={skillGauge} color={allyDef.borderColor} />}

            {/* Corner decorations */}
            <View style={[styles.cornerTL, { borderTopColor: allyDef.borderColor, borderLeftColor: allyDef.borderColor }]} />
            <View style={[styles.cornerTR, { borderTopColor: allyDef.borderColor, borderRightColor: allyDef.borderColor }]} />
            <View style={[styles.cornerBL, { borderBottomColor: allyDef.borderColor, borderLeftColor: allyDef.borderColor }]} />
            <View style={[styles.cornerBR, { borderBottomColor: allyDef.borderColor, borderRightColor: allyDef.borderColor }]} />

            {/* Character thumbnail (fallback-safe, no missing asset issue) */}
            <AllyAvatar name={allyDef.name} color={allyDef.borderColor} />

            {/* Element badge */}
            <View style={[styles.labelBadge, { backgroundColor: allyDef.borderColor + "CC" }]}>
              <Text style={styles.labelBadgeText}>{allyDef.label}</Text>
            </View>

            {/* Giant skill icon badge */}
            <View style={styles.giantBadge}>
              <Text style={styles.giantBadgeText}>⭐</Text>
            </View>

            {/* Skill ready badge — top-left corner */}
            {isActive && skillGauge >= SKILL_GAUGE_MAX && (
              <View style={[styles.skillReadyBadge, { borderColor: allyDef.borderColor }]}>
                <Text style={styles.skillReadyIcon}>!</Text>
              </View>
            )}
            {skillText ? (
              <View style={styles.skillTextChip}>
                <Text style={styles.skillTextChipText}>{skillText}</Text>
              </View>
            ) : null}

            {/* 남은 턴 overlay on portrait */}
            {isCurrentTurn && (
              <View style={styles.turnsLeftChip} pointerEvents="none">
                <Text style={[styles.turnsLeftChipText, { color: allyDef.borderColor }]}>
                  현재 턴
                </Text>
              </View>
            )}

            {/* Attack flash */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, {
                backgroundColor: allyDef.borderColor,
                opacity: glowAnim,
                borderRadius: 8,
              }]}
            />
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, {
                backgroundColor: "#22C55E",
                opacity: healSparkAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.32] }),
                borderRadius: 8,
                transform: [{ scale: healSparkAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }],
              }]}
            />
            {healText !== null ? (
              <Animated.Text
                style={[
                  styles.healPerPortrait,
                  {
                    opacity: healTextAnim,
                    transform: [{ translateY: healTextAnim.interpolate({ inputRange: [0, 1], outputRange: [6, -14] }) }],
                  },
                ]}
              >
                +{healText.toLocaleString()}
              </Animated.Text>
            ) : null}

            {isDead && (
              <View style={styles.deadX}>
                <Text style={styles.deadXText}>✕</Text>
              </View>
            )}

            {/* HP bar — inside portrait, bottom */}
            <View style={[styles.hpBarInside, { backgroundColor: "rgba(0,0,0,0.38)" }]}>
              <Animated.View style={[styles.hpBarInsideFill, {
                backgroundColor: hpColor,
                width: hpAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
              }]} />
              <Text style={styles.hpNumInside}>{isDead ? "전사" : hp.toLocaleString()}</Text>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>

      {/* Vertical skill gauge bar — right of portrait */}
      <View style={{ alignItems: "center", gap: 3 }}>
        {isActive && (
          <View style={[styles.vGaugeTrack, {
            borderColor: allyDef.borderColor + "88",
            height: PORTRAIT_H,
          }]}>
            <Animated.View style={[styles.vGaugeFill, {
              backgroundColor: skillReady ? "#FFD700" : allyDef.borderColor,
              height: vGaugeAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            }]} />
            {skillReady && (
              <View style={styles.vGaugeReadyDot}>
                <Text style={{ fontSize: 7, color: "#7C2D12", fontWeight: "900" }}>!</Text>
              </View>
            )}
          </View>
        )}
        {/* ATK buff icon */}
        {atkBuffActive && (
          <View style={styles.atkBuffBadge}>
            <Text style={styles.atkBuffText}>⚡</Text>
          </View>
        )}
      </View>

      <SkillInfoModal
        visible={showSkill}
        allyIdx={allyIdx}
        allyDef={allyDef}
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
  const { allies, currentAllyIdx, allyTurnsLeft, combatHits, allySkillGauges, allyAtkBuffActive, allySkillTexts } = useGame();
  const allyFlashOp  = useRef(new Animated.Value(0)).current;
  const lastHitIdRef = useRef<string | null>(null);
  const animRef      = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!combatHits.length) return;
    const latest = combatHits[combatHits.length - 1];
    if (latest.id === lastHitIdRef.current || latest.targetType !== "ally" || latest.heal) return;
    lastHitIdRef.current = latest.id;
    const strength = latest.strong ? 0.55 : 0.38;
    animRef.current?.stop();
    animRef.current = Animated.sequence([
      Animated.timing(allyFlashOp, { toValue: strength, duration: 80,  useNativeDriver: true }),
      Animated.timing(allyFlashOp, { toValue: 0,        duration: 480, useNativeDriver: true }),
    ]);
    animRef.current.start();
  }, [combatHits]);

  const [stripSize, setStripSize] = useState({ w: SW, h: 120 });

  return (
    <View
      style={styles.strip}
      onLayout={(e) => setStripSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <PixelArtBg w={stripSize.w} h={stripSize.h} />
      {allies.map((def, i) => {
        const allyState = allies[i];
        return (
          <Portrait
            key={def.id}
            ally={{ ...def, hp: allyState?.hp ?? def.maxHp } as any}
            allyDef={def}
            hp={allyState?.hp ?? def.maxHp}
            isCurrentTurn={currentAllyIdx === i}
            isAttacking={attackingElement === def.element}
            skillGauge={allySkillGauges[i] ?? 0}
            allyIdx={i}
            turnsLeft={allyTurnsLeft}
            atkBuffActive={allyAtkBuffActive}
            skillText={allySkillTexts[i]}
            combatHits={combatHits}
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
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: 6,
    backgroundColor: "#F0F6FF",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#C8D8F0",
    overflow: "hidden",
    position: "relative",
  },
  portraitGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  portraitWrap: {
    alignItems: "center",
    position: "relative",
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
  neonSide:   { position: "absolute" },
  neonTop:    { top: 0,    left: 0 },
  neonRight:  { right: 0,  top: 0 },
  neonBottom: { bottom: 0, left: 0 },
  neonLeft:   { left: 0,   top: 0 },
  avatarWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  labelBadge: {
    position: "absolute", top: 4, right: 4,
    borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1, zIndex: 10,
  },
  labelBadgeText: { fontSize: 9, fontWeight: "900", color: "#FFFFFF", letterSpacing: 0.3 },
  giantBadge: {
    position: "absolute", top: 4, left: 4,
    borderRadius: 4, backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 2, paddingVertical: 1, zIndex: 10,
  },
  giantBadgeText: { fontSize: 9 },
  cornerTL: { position: "absolute", top: -1, left: -1,    width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderLeftWidth: 2.5, zIndex: 5 },
  cornerTR: { position: "absolute", top: -1, right: -1,   width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: 2.5, borderRightWidth: 2.5, zIndex: 5 },
  cornerBL: { position: "absolute", bottom: -1, left: -1,  width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderLeftWidth: 2.5, zIndex: 5 },
  cornerBR: { position: "absolute", bottom: -1, right: -1, width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: 2.5, borderRightWidth: 2.5, zIndex: 5 },
  deadX: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.65)", zIndex: 30,
  },
  deadXText: { color: "#EF4444", fontWeight: "900", fontSize: 28 },
  hpBarInside: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    height: 14, overflow: "hidden",
    alignItems: "center", justifyContent: "center",
    zIndex: 15,
  },
  hpBarInsideFill: {
    position: "absolute", left: 0, top: 0, bottom: 0,
  },
  hpNumInside: {
    fontSize: 7, fontWeight: "900", color: "#FFFFFF", zIndex: 1, letterSpacing: 0.3,
    textShadowColor: "rgba(0,0,0,0.6)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2,
  },
  healPerPortrait: {
    position: "absolute",
    top: 14,
    left: 4,
    right: 4,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "900",
    color: "#86EFAC",
    textShadowColor: "rgba(0,0,0,0.65)",
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
    zIndex: 30,
  },
  skillReadyBadge: {
    position: "absolute",
    top: 3, left: 3,
    width: 18, height: 18,
    borderRadius: 9,
    backgroundColor: "#FFD700",
    borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
    zIndex: 25,
  },
  skillReadyIcon: {
    fontSize: 11, fontWeight: "900", color: "#7C2D12",
    lineHeight: 14,
  },
  skillTextChip: {
    position: "absolute",
    top: -16,
    alignSelf: "center",
    backgroundColor: "rgba(17,24,39,0.92)",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    zIndex: 40,
  },
  skillTextChipText: {
    color: "#FDE68A",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  vGaugeTrack: {
    width: 7,
    borderWidth: 1,
    borderRadius: 4,
    backgroundColor: "rgba(0,0,0,0.12)",
    overflow: "hidden",
    justifyContent: "flex-end",
    position: "relative",
    marginLeft: 2,
    alignSelf: "center",
  },
  vGaugeFill: {
    width: "100%",
    borderRadius: 3,
  },
  vGaugeReadyDot: {
    position: "absolute",
    top: 2, left: 0, right: 0,
    alignItems: "center",
  },
  atkBuffBadge: {
    backgroundColor: "#FF6600",
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 2,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FFCC00",
  },
  atkBuffText: {
    fontSize: 10,
    fontWeight: "900",
  },
  turnsLeftChip: {
    position: "absolute",
    bottom: 18,
    left: 0, right: 0,
    alignItems: "center",
    zIndex: 20,
  },
  turnsLeftChipText: {
    fontSize: 8, fontWeight: "900", letterSpacing: 0.4,
    backgroundColor: "rgba(255,255,255,0.92)",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
  },
});
