import React, { useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { ALLY_SKILLS } from "@/context/GameContext";

// ─── Unit data ────────────────────────────────────────────────────────────────

type Grade = "normal" | "hero" | "legend";
type ElementType = "불" | "물" | "빛" | "바람" | "땅" | "어둠" | "번개";

type UnitSkill = {
  name: string;
  type: "active" | "passive" | "leader";
  icon: string;
  desc: string;
};

type Unit = {
  id: string;
  name: string;
  grade: Grade;
  element: ElementType;
  elementColor: string;
  bgColors: [string, string];
  emoji: string;
  atk: number;
  def: number;
  hp: number;
  stars: number;
  owned: boolean;
  skills: UnitSkill[];
};

const ELEMENT_COLOR: Record<ElementType, string> = {
  불:   "#EF4444",
  물:   "#3B82F6",
  빛:   "#EAB308",
  바람: "#22C55E",
  땅:   "#A78BFA",
  어둠: "#6B7280",
  번개: "#F59E0B",
};

const ELEMENT_BG: Record<ElementType, [string, string]> = {
  불:   ["#FFF1F0", "#FECACA"],
  물:   ["#EFF6FF", "#BFDBFE"],
  빛:   ["#FEFCE8", "#FEF08A"],
  바람: ["#F0FDF4", "#BBF7D0"],
  땅:   ["#F5F3FF", "#DDD6FE"],
  어둠: ["#F9FAFB", "#E5E7EB"],
  번개: ["#FFFBEB", "#FDE68A"],
};

const DEFAULT_SKILLS: UnitSkill[] = [
  { name: "일반 공격",  type: "active",  icon: "⚔️", desc: "적에게 공격력의 150% 데미지를 입힙니다." },
  { name: "방어 태세",  type: "passive", icon: "🛡️", desc: "받는 데미지를 5% 감소시킵니다." },
  { name: "동료 강화",  type: "leader",  icon: "👑", desc: "파티 전체의 공격력이 5% 증가합니다." },
];

function makeSkills(active: string, activeDesc: string, activeIcon: string): UnitSkill[] {
  return [
    { name: active,      type: "active",  icon: activeIcon, desc: activeDesc },
    { name: "방어 태세",  type: "passive", icon: "🛡️", desc: "받는 데미지를 5% 감소시킵니다." },
    { name: "동료 강화",  type: "leader",  icon: "👑", desc: "파티 전체의 공격력이 5% 증가합니다." },
  ];
}

const ALL_UNITS: Unit[] = [
  // ─── Hero (10) — player allies first ────────────────────────────────────────
  {
    id: "akane", name: "아카네", grade: "hero", element: "불",
    elementColor: ELEMENT_COLOR["불"], bgColors: ELEMENT_BG["불"],
    emoji: "🔥", atk: 890, def: 360, hp: 18000, stars: 4, owned: true,
    skills: (ALLY_SKILLS["fire"] ?? DEFAULT_SKILLS) as UnitSkill[],
  },
  {
    id: "miyu", name: "미유", grade: "hero", element: "물",
    elementColor: ELEMENT_COLOR["물"], bgColors: ELEMENT_BG["물"],
    emoji: "💧", atk: 400, def: 600, hp: 35000, stars: 4, owned: true,
    skills: (ALLY_SKILLS["water"] ?? DEFAULT_SKILLS) as UnitSkill[],
  },
  {
    id: "shizuka", name: "시즈카", grade: "hero", element: "빛",
    elementColor: ELEMENT_COLOR["빛"], bgColors: ELEMENT_BG["빛"],
    emoji: "⚡", atk: 780, def: 490, hp: 28000, stars: 4, owned: true,
    skills: (ALLY_SKILLS["light"] ?? DEFAULT_SKILLS) as UnitSkill[],
  },
  {
    id: "ryu",  name: "류진", grade: "hero", element: "번개",
    elementColor: ELEMENT_COLOR["번개"], bgColors: ELEMENT_BG["번개"],
    emoji: "🌩️", atk: 950, def: 300, hp: 20000, stars: 4, owned: false,
    skills: makeSkills("뇌격 강타", "번개 에너지로 공격력의 700% 데미지.", "🌩️"),
  },
  {
    id: "nagi",  name: "나기", grade: "hero", element: "바람",
    elementColor: ELEMENT_COLOR["바람"], bgColors: ELEMENT_BG["바람"],
    emoji: "🌿", atk: 620, def: 550, hp: 30000, stars: 4, owned: false,
    skills: makeSkills("폭풍 질주", "아군 전체의 회피율을 20% 올립니다.", "🌿"),
  },
  {
    id: "sora",  name: "소라", grade: "hero", element: "빛",
    elementColor: ELEMENT_COLOR["빛"], bgColors: ELEMENT_BG["빛"],
    emoji: "✨", atk: 700, def: 520, hp: 24000, stars: 4, owned: false,
    skills: makeSkills("성스러운 빛", "모든 아군의 디버프를 해제합니다.", "✨"),
  },
  {
    id: "kira",  name: "키라", grade: "hero", element: "어둠",
    elementColor: ELEMENT_COLOR["어둠"], bgColors: ELEMENT_BG["어둠"],
    emoji: "🌑", atk: 1050, def: 220, hp: 16000, stars: 4, owned: false,
    skills: makeSkills("암흑 일격", "공격력의 900% 단일 데미지.", "🌑"),
  },
  {
    id: "terra", name: "테라", grade: "hero", element: "땅",
    elementColor: ELEMENT_COLOR["땅"], bgColors: ELEMENT_BG["땅"],
    emoji: "🌍", atk: 500, def: 800, hp: 40000, stars: 4, owned: false,
    skills: makeSkills("대지의 방어", "아군 전체에 방어막을 씌웁니다.", "🌍"),
  },
  {
    id: "len",  name: "렌", grade: "hero", element: "불",
    elementColor: ELEMENT_COLOR["불"], bgColors: ELEMENT_BG["불"],
    emoji: "🔥", atk: 820, def: 410, hp: 22000, stars: 4, owned: false,
    skills: makeSkills("화염 폭발", "공격력의 600% 범위 데미지.", "💥"),
  },
  {
    id: "yuki",  name: "유키", grade: "hero", element: "물",
    elementColor: ELEMENT_COLOR["물"], bgColors: ELEMENT_BG["물"],
    emoji: "❄️", atk: 450, def: 700, hp: 33000, stars: 4, owned: false,
    skills: makeSkills("빙결의 노래", "적의 속도를 40% 감소시킵니다.", "❄️"),
  },

  // ─── Legend (5) ───────────────────────────────────────────────────────────
  {
    id: "solaris", name: "솔라리스", grade: "legend", element: "빛",
    elementColor: ELEMENT_COLOR["빛"], bgColors: ["#FEFCE8", "#FFF3B0"],
    emoji: "☀️", atk: 1800, def: 700, hp: 80000, stars: 5, owned: false,
    skills: makeSkills("태양의 심판", "공격력의 1500% 데미지 + 디버프 해제.", "☀️"),
  },
  {
    id: "abyss",   name: "어비스", grade: "legend", element: "어둠",
    elementColor: ELEMENT_COLOR["어둠"], bgColors: ["#1A1A2E", "#16213E"],
    emoji: "🕳️", atk: 2000, def: 500, hp: 70000, stars: 5, owned: false,
    skills: makeSkills("심연의 흡수", "적 HP의 30%를 흡수합니다.", "🕳️"),
  },
  {
    id: "stormking", name: "폭풍왕", grade: "legend", element: "바람",
    elementColor: ELEMENT_COLOR["바람"], bgColors: ["#F0FDF4", "#D1FAE5"],
    emoji: "🌪️", atk: 1600, def: 800, hp: 90000, stars: 5, owned: false,
    skills: makeSkills("폭풍의 왕", "아군 전체 공격력 50% 상승 (2턴).", "🌪️"),
  },
  {
    id: "volcan",  name: "볼칸", grade: "legend", element: "불",
    elementColor: ELEMENT_COLOR["불"], bgColors: ["#FFF1F0", "#FFDAD5"],
    emoji: "🌋", atk: 1900, def: 600, hp: 75000, stars: 5, owned: false,
    skills: makeSkills("마그마 폭발", "전체 적에게 공격력의 1200% 데미지.", "🌋"),
  },
  {
    id: "thalassa", name: "탈라사", grade: "legend", element: "물",
    elementColor: ELEMENT_COLOR["물"], bgColors: ["#EFF6FF", "#DBEAFE"],
    emoji: "🌊", atk: 1400, def: 900, hp: 100000, stars: 5, owned: false,
    skills: makeSkills("해신의 축복", "아군 전체 HP를 40% 회복합니다.", "🌊"),
  },

  // ─── Normal (20) ─────────────────────────────────────────────────────────
  {
    id: "kan",    name: "칸",    grade: "normal", element: "불",  elementColor: ELEMENT_COLOR["불"],  bgColors: ELEMENT_BG["불"],  emoji: "⚔️", atk: 600, def: 250, hp: 12000, stars: 3, owned: false, skills: makeSkills("검격",    "공격력의 200% 데미지.", "⚔️") },
  {
    id: "bron",   name: "브론",  grade: "normal", element: "불",  elementColor: ELEMENT_COLOR["불"],  bgColors: ELEMENT_BG["불"],  emoji: "🪓", atk: 560, def: 300, hp: 14000, stars: 3, owned: false, skills: makeSkills("강타",    "공격력의 180% 데미지.", "🪓") },
  {
    id: "sol",    name: "솔",    grade: "normal", element: "불",  elementColor: ELEMENT_COLOR["불"],  bgColors: ELEMENT_BG["불"],  emoji: "🗡️", atk: 640, def: 200, hp: 11000, stars: 3, owned: false, skills: makeSkills("화염 베기", "공격력의 220% 데미지.", "🗡️") },
  {
    id: "kor",    name: "코르",  grade: "normal", element: "불",  elementColor: ELEMENT_COLOR["불"],  bgColors: ELEMENT_BG["불"],  emoji: "🔱", atk: 580, def: 270, hp: 13000, stars: 3, owned: false, skills: makeSkills("분노",    "공격력의 160% 데미지.", "🔱") },
  {
    id: "aqua",   name: "아쿠아", grade: "normal", element: "물", elementColor: ELEMENT_COLOR["물"],  bgColors: ELEMENT_BG["물"],  emoji: "🌊", atk: 350, def: 450, hp: 20000, stars: 3, owned: false, skills: makeSkills("물의 영혼", "아군 1명 HP 10% 회복.", "🌊") },
  {
    id: "tide",   name: "타이드", grade: "normal", element: "물", elementColor: ELEMENT_COLOR["물"],  bgColors: ELEMENT_BG["물"],  emoji: "💦", atk: 320, def: 480, hp: 22000, stars: 3, owned: false, skills: makeSkills("파도 방어", "자신에게 방어막 부여.", "💦") },
  {
    id: "frost",  name: "프로스트",grade: "normal", element: "물", elementColor: ELEMENT_COLOR["물"], bgColors: ELEMENT_BG["물"],  emoji: "❄️", atk: 380, def: 420, hp: 18000, stars: 3, owned: false, skills: makeSkills("빙결",    "적의 속도 20% 감소.", "❄️") },
  {
    id: "marin",  name: "마린",  grade: "normal", element: "물",  elementColor: ELEMENT_COLOR["물"],  bgColors: ELEMENT_BG["물"],  emoji: "🐚", atk: 300, def: 500, hp: 25000, stars: 3, owned: false, skills: makeSkills("해류",    "공격력의 130% 데미지.", "🐚") },
  {
    id: "gale",   name: "게일",  grade: "normal", element: "바람", elementColor: ELEMENT_COLOR["바람"], bgColors: ELEMENT_BG["바람"], emoji: "💨", atk: 520, def: 320, hp: 15000, stars: 3, owned: false, skills: makeSkills("바람 화살", "공격력의 210% 데미지.", "💨") },
  {
    id: "swift",  name: "스위프트", grade: "normal", element: "바람", elementColor: ELEMENT_COLOR["바람"], bgColors: ELEMENT_BG["바람"], emoji: "🦅", atk: 550, def: 280, hp: 13000, stars: 3, owned: false, skills: makeSkills("급강하", "공격력의 240% 데미지.", "🦅") },
  {
    id: "zeph",   name: "제프",  grade: "normal", element: "바람", elementColor: ELEMENT_COLOR["바람"], bgColors: ELEMENT_BG["바람"], emoji: "🌬️", atk: 480, def: 360, hp: 16000, stars: 3, owned: false, skills: makeSkills("폭풍", "적 전체 공격력의 100% 데미지.", "🌬️") },
  {
    id: "air",    name: "에어",  grade: "normal", element: "바람", elementColor: ELEMENT_COLOR["바람"], bgColors: ELEMENT_BG["바람"], emoji: "🎐", atk: 500, def: 340, hp: 14000, stars: 3, owned: false, skills: makeSkills("비상", "공격력의 190% 데미지.", "🎐") },
  {
    id: "lux",    name: "룩스",  grade: "normal", element: "빛",  elementColor: ELEMENT_COLOR["빛"],  bgColors: ELEMENT_BG["빛"],  emoji: "💫", atk: 620, def: 380, hp: 16000, stars: 3, owned: false, skills: makeSkills("빛의 검", "공격력의 200% 데미지.", "💫") },
  {
    id: "aria",   name: "아리아", grade: "normal", element: "빛", elementColor: ELEMENT_COLOR["빛"],  bgColors: ELEMENT_BG["빛"],  emoji: "🌟", atk: 550, def: 440, hp: 19000, stars: 3, owned: false, skills: makeSkills("성스러운 기도", "HP 8% 회복.", "🌟") },
  {
    id: "seraph", name: "세라프", grade: "normal", element: "빛", elementColor: ELEMENT_COLOR["빛"],  bgColors: ELEMENT_BG["빛"],  emoji: "😇", atk: 580, def: 410, hp: 17000, stars: 3, owned: false, skills: makeSkills("천사의 축복", "아군 전체 방어력 20% 상승.", "😇") },
  {
    id: "dawn",   name: "던",    grade: "normal", element: "빛",  elementColor: ELEMENT_COLOR["빛"],  bgColors: ELEMENT_BG["빛"],  emoji: "🌄", atk: 600, def: 370, hp: 15000, stars: 3, owned: false, skills: makeSkills("새벽 빛", "공격력의 170% 데미지.", "🌄") },
  {
    id: "shade",  name: "쉐이드", grade: "normal", element: "어둠", elementColor: ELEMENT_COLOR["어둠"], bgColors: ELEMENT_BG["어둠"], emoji: "🦇", atk: 720, def: 220, hp: 11000, stars: 3, owned: false, skills: makeSkills("어둠의 검", "공격력의 260% 데미지.", "🦇") },
  {
    id: "raven",  name: "레이븐", grade: "normal", element: "어둠", elementColor: ELEMENT_COLOR["어둠"], bgColors: ELEMENT_BG["어둠"], emoji: "🐦‍⬛", atk: 680, def: 250, hp: 12000, stars: 3, owned: false, skills: makeSkills("그림자 베기", "공격력의 230% 데미지.", "🐦‍⬛") },
  {
    id: "night",  name: "나이트", grade: "normal", element: "어둠", elementColor: ELEMENT_COLOR["어둠"], bgColors: ELEMENT_BG["어둠"], emoji: "🌚", atk: 700, def: 230, hp: 11500, stars: 3, owned: false, skills: makeSkills("밤의 습격", "공격력의 250% 데미지.", "🌚") },
  {
    id: "ghost",  name: "고스트", grade: "normal", element: "어둠", elementColor: ELEMENT_COLOR["어둠"], bgColors: ELEMENT_BG["어둠"], emoji: "👻", atk: 660, def: 270, hp: 13000, stars: 3, owned: false, skills: makeSkills("혼령 일격", "공격력의 220% 데미지.", "👻") },
];

// ─── Grade config ─────────────────────────────────────────────────────────────

const GRADE_CONFIG: Record<Grade, { label: string; starColor: string; gradientColors: [string, string] }> = {
  normal: { label: "일반",   starColor: "#94A3B8", gradientColors: ["#F1F5F9", "#E2E8F0"] },
  hero:   { label: "영웅",   starColor: "#8B5CF6", gradientColors: ["#F5F3FF", "#DDD6FE"] },
  legend: { label: "전설",   starColor: "#EAB308", gradientColors: ["#FEFCE8", "#FEF08A"] },
};

const GRADES: Grade[] = ["normal", "hero", "legend"];

// ─── Unit card thumbnail ──────────────────────────────────────────────────────

function UnitThumb({ unit, onPress }: { unit: Unit; onPress: () => void }) {
  const cfg   = GRADE_CONFIG[unit.grade];
  const stars = Array.from({ length: unit.stars }, (_, i) => i);

  if (!unit.owned) {
    return (
      <TouchableOpacity onPress={onPress} style={thumbStyles.wrap} activeOpacity={0.7}>
        <LinearGradient colors={["#1E2337", "#2D3557"]} style={thumbStyles.thumb}>
          <Text style={thumbStyles.locked}>🔒</Text>
          <Text style={thumbStyles.lockedTxt}>???</Text>
        </LinearGradient>
        <View style={thumbStyles.starsRow}>
          {stars.map((i) => (
            <Text key={i} style={[thumbStyles.star, { color: cfg.starColor }]}>★</Text>
          ))}
        </View>
        <Text style={thumbStyles.nameText} numberOfLines={1}>{unit.name}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity onPress={onPress} style={thumbStyles.wrap} activeOpacity={0.8}>
      <LinearGradient colors={unit.bgColors} style={thumbStyles.thumb}>
        <View style={[thumbStyles.elemBadge, { backgroundColor: unit.elementColor }]}>
          <Text style={thumbStyles.elemTxt}>{unit.element}</Text>
        </View>
        <Text style={thumbStyles.emoji}>{unit.emoji}</Text>
        <View style={[thumbStyles.gradeBar, { backgroundColor: unit.elementColor }]} />
      </LinearGradient>
      <View style={thumbStyles.starsRow}>
        {stars.map((i) => (
          <Text key={i} style={[thumbStyles.star, { color: cfg.starColor }]}>★</Text>
        ))}
      </View>
      <Text style={thumbStyles.nameText} numberOfLines={1}>{unit.name}</Text>
    </TouchableOpacity>
  );
}

const thumbStyles = StyleSheet.create({
  wrap:     { width: 80, alignItems: "center", gap: 3 },
  thumb:    { width: 80, height: 96, borderRadius: 12, alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", borderWidth: 1.5, borderColor: "rgba(0,0,0,0.06)" },
  locked:   { fontSize: 28, opacity: 0.5 },
  lockedTxt:{ color: "rgba(255,255,255,0.3)", fontSize: 11, fontWeight: "700" },
  emoji:    { fontSize: 38, zIndex: 1 },
  elemBadge:{ position: "absolute", top: 5, right: 5, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  elemTxt:  { fontSize: 9, fontWeight: "800", color: "#FFF" },
  gradeBar: { position: "absolute", bottom: 0, left: 0, right: 0, height: 3 },
  starsRow: { flexDirection: "row", gap: 1 },
  star:     { fontSize: 8, lineHeight: 10 },
  nameText: { fontSize: 11, fontWeight: "700", color: "#1A1A3E", textAlign: "center", maxWidth: 80 },
});

// ─── Unit info popup ──────────────────────────────────────────────────────────

function UnitInfoModal({ unit, visible, onClose }: {
  unit: Unit | null; visible: boolean; onClose: () => void;
}) {
  const [showSkillIdx, setShowSkillIdx] = useState<number | null>(null);

  if (!unit) return null;
  const cfg = GRADE_CONFIG[unit.grade];
  const typeLabel: Record<string, string> = { active: "액티브", passive: "패시브", leader: "리더" };
  const typeBg: Record<string, string>    = { active: "#6C3AED", passive: "#0369A1", leader: "#B45309" };
  const stars = Array.from({ length: unit.stars }, (_, i) => i);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={popStyles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={popStyles.card} onPress={() => {}}>
          {/* Header */}
          <LinearGradient colors={unit.owned ? unit.bgColors : ["#1E2337","#2D3557"]} style={popStyles.header}>
            <Text style={popStyles.headerEmoji}>{unit.owned ? unit.emoji : "🔒"}</Text>
            <View style={popStyles.headerInfo}>
              <Text style={[popStyles.headerName, { color: unit.owned ? "#1A1A3E" : "#AAA" }]}>
                {unit.owned ? unit.name : "???"}
              </Text>
              <View style={popStyles.starsRow}>
                {stars.map((i) => (
                  <Text key={i} style={[popStyles.star, { color: cfg.starColor }]}>★</Text>
                ))}
              </View>
              <View style={[popStyles.gradeBadge, { backgroundColor: unit.elementColor }]}>
                <Text style={popStyles.gradeLabel}>{cfg.label}  {unit.element}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={popStyles.closeBtn}>
              <Text style={popStyles.closeTxt}>✕</Text>
            </TouchableOpacity>
          </LinearGradient>

          {unit.owned ? (
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Stats */}
              <View style={popStyles.section}>
                <Text style={popStyles.sectionTitle}>📊 스탯</Text>
                <View style={popStyles.statGrid}>
                  {([["⚔️ ATK", unit.atk], ["🛡️ DEF", unit.def], ["❤️ HP", unit.hp]] as [string, number][]).map(([k, v]) => (
                    <View key={k} style={popStyles.statBox}>
                      <Text style={popStyles.statKey}>{k}</Text>
                      <Text style={popStyles.statVal}>{v.toLocaleString()}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Evolution stars */}
              <View style={popStyles.section}>
                <Text style={popStyles.sectionTitle}>⭐ 진화</Text>
                <View style={popStyles.evolRow}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Text key={i} style={{ fontSize: 22, color: i < unit.stars ? cfg.starColor : "#DDD" }}>★</Text>
                  ))}
                </View>
              </View>

              {/* Item slots */}
              <View style={popStyles.section}>
                <Text style={popStyles.sectionTitle}>🎒 장비 슬롯</Text>
                <View style={popStyles.itemGrid}>
                  {Array.from({ length: 6 }, (_, i) => (
                    <View key={i} style={popStyles.itemSlot}>
                      <Text style={popStyles.itemEmpty}>＋</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Skills */}
              <View style={popStyles.section}>
                <Text style={popStyles.sectionTitle}>⚔️ 스킬</Text>
                <View style={popStyles.skillList}>
                  {unit.skills.map((skill, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={popStyles.skillRow}
                      onPress={() => setShowSkillIdx(showSkillIdx === idx ? null : idx)}
                      activeOpacity={0.8}
                    >
                      <Text style={popStyles.skillIcon}>{skill.icon}</Text>
                      <View style={[popStyles.typePill, { backgroundColor: typeBg[skill.type] }]}>
                        <Text style={popStyles.typePillTxt}>{typeLabel[skill.type]}</Text>
                      </View>
                      <Text style={popStyles.skillName}>{skill.name}</Text>
                      <Text style={popStyles.skillArrow}>{showSkillIdx === idx ? "▲" : "▼"}</Text>
                    </TouchableOpacity>
                  ))}
                  {showSkillIdx !== null && (
                    <View style={popStyles.skillDescBox}>
                      <Text style={popStyles.skillDescTxt}>{unit.skills[showSkillIdx]?.desc}</Text>
                    </View>
                  )}
                </View>
              </View>
            </ScrollView>
          ) : (
            <View style={popStyles.lockedBody}>
              <Text style={popStyles.lockedBodyEmoji}>🔒</Text>
              <Text style={popStyles.lockedBodyTxt}>소환하여 해금할 수 있습니다.</Text>
            </View>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const popStyles = StyleSheet.create({
  overlay:     { flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", alignItems: "center", padding: 16 },
  card:        { width: "100%", maxWidth: 360, backgroundColor: "#FFF", borderRadius: 24, overflow: "hidden", maxHeight: "85%" as any },
  header:      { flexDirection: "row", alignItems: "center", padding: 16, gap: 12 },
  headerEmoji: { fontSize: 44 },
  headerInfo:  { flex: 1, gap: 4 },
  headerName:  { fontSize: 20, fontWeight: "900" },
  starsRow:    { flexDirection: "row", gap: 2 },
  star:        { fontSize: 14 },
  gradeBadge:  { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  gradeLabel:  { fontSize: 11, fontWeight: "800", color: "#FFF" },
  closeBtn:    { width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.7)", alignItems: "center", justifyContent: "center" },
  closeTxt:    { fontSize: 14, color: "#333", fontWeight: "700" },
  section:     { padding: 16, gap: 10, borderTopWidth: 1, borderTopColor: "#F0F0F8" },
  sectionTitle:{ fontSize: 13, fontWeight: "900", color: "#1A1A3E" },
  statGrid:    { flexDirection: "row", gap: 8 },
  statBox:     { flex: 1, backgroundColor: "#F8FAFF", borderRadius: 10, padding: 10, alignItems: "center", gap: 4 },
  statKey:     { fontSize: 10, color: "#778899", fontWeight: "700" },
  statVal:     { fontSize: 16, fontWeight: "900", color: "#1A1A3E" },
  evolRow:     { flexDirection: "row", gap: 6, justifyContent: "center" },
  itemGrid:    { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  itemSlot:    { width: 44, height: 44, borderRadius: 10, backgroundColor: "#F4F6FF", borderWidth: 1.5, borderColor: "#DDE0F0", borderStyle: "dashed", alignItems: "center", justifyContent: "center" },
  itemEmpty:   { fontSize: 18, color: "#BBCCE0", fontWeight: "300" },
  skillList:   { gap: 6 },
  skillRow:    { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F8FAFF", borderRadius: 10, padding: 10 },
  skillIcon:   { fontSize: 18 },
  typePill:    { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  typePillTxt: { fontSize: 9, fontWeight: "800", color: "#FFF" },
  skillName:   { flex: 1, fontSize: 13, fontWeight: "700", color: "#1A1A3E" },
  skillArrow:  { fontSize: 10, color: "#99AABB" },
  skillDescBox:{ backgroundColor: "#F0F4FF", borderRadius: 10, padding: 12, marginTop: 2 },
  skillDescTxt:{ fontSize: 12, color: "#445566", lineHeight: 18 },
  lockedBody:  { padding: 40, alignItems: "center", gap: 12 },
  lockedBodyEmoji:{ fontSize: 48 },
  lockedBodyTxt:  { fontSize: 14, color: "#99AABB", fontWeight: "600" },
});

// ─── Main codex screen ────────────────────────────────────────────────────────

export default function CodexScreen() {
  const insets         = useSafeAreaInsets();
  const [tab, setTab]  = useState<Grade>("hero");
  const [selected, setSelected] = useState<Unit | null>(null);

  const units = ALL_UNITS.filter((u) => u.grade === tab);
  const cfg   = GRADE_CONFIG[tab];

  return (
    <View style={[screenStyles.root, { paddingTop: Platform.OS === "web" ? 48 : insets.top }]}>
      {/* Header */}
      <LinearGradient colors={["#1A1A3E", "#2D2060"]} style={screenStyles.header}>
        <TouchableOpacity onPress={() => router.back()} style={screenStyles.backBtn} activeOpacity={0.8}>
          <Text style={screenStyles.backTxt}>← 뒤로</Text>
        </TouchableOpacity>
        <Text style={screenStyles.headerTitle}>📖 도감</Text>
        <View style={{ width: 70 }} />
      </LinearGradient>

      {/* Grade tabs */}
      <View style={screenStyles.tabs}>
        {GRADES.map((g) => {
          const c   = GRADE_CONFIG[g];
          const active = g === tab;
          return (
            <TouchableOpacity
              key={g}
              style={[screenStyles.tab, active && { borderBottomColor: c.starColor, borderBottomWidth: 3, backgroundColor: `${c.starColor}15` }]}
              onPress={() => setTab(g)}
              activeOpacity={0.8}
            >
              <Text style={[screenStyles.tabLabel, active && { color: c.starColor, fontWeight: "900" }]}>
                {c.label}
              </Text>
              <Text style={[screenStyles.tabCount, { color: c.starColor }]}>
                {ALL_UNITS.filter((u) => u.grade === g).length}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Unit grid */}
      <FlatList
        data={units}
        keyExtractor={(item) => item.id}
        numColumns={3}
        contentContainerStyle={[screenStyles.grid, { paddingBottom: insets.bottom + 20 }]}
        columnWrapperStyle={screenStyles.row}
        renderItem={({ item }) => (
          <UnitThumb unit={item} onPress={() => setSelected(item)} />
        )}
      />

      <UnitInfoModal
        unit={selected}
        visible={selected !== null}
        onClose={() => setSelected(null)}
      />
    </View>
  );
}

const screenStyles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: "#F8F9FF" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14 },
  headerTitle: { fontSize: 20, fontWeight: "900", color: "#FFFFFF", letterSpacing: 1 },
  backBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.12)" },
  backTxt: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  tabs:   { flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#EEEEFA" },
  tab:    { flex: 1, alignItems: "center", paddingVertical: 12, gap: 2, borderBottomWidth: 3, borderBottomColor: "transparent" },
  tabLabel:{ fontSize: 14, fontWeight: "700", color: "#889AAA" },
  tabCount:{ fontSize: 10, fontWeight: "800" },
  grid:   { padding: 16, gap: 14 },
  row:    { gap: 14, justifyContent: "flex-start" },
});
