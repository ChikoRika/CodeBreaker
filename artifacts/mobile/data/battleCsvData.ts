import type { Element } from "@/context/GameContext";

export type CsvUnit = {
  unitId: number;
  name: string;
  elementRaw: string;
  element: Element;
  maxHp: number;
  atk: number;
  def: number;
  critRate: number;
  critDmg: number;
  imgFull: string;
  imgThumb: string;
};

export type CsvSkill = {
  skillId: number;
  name: string;
  trigger: "Normal" | "Active" | "BigBlock" | "BossAction";
  target: string;
  powerMultiplier: number;
  vfxProjectile: string;
  vfxHit: string;
  projectileSpeed: number;
  sndCast: string;
  sndHit: string;
  description: string;
};

export type CsvUnitSkillLink = {
  linkId: number;
  unitId: number;
  skillId: number;
  slotIndex: 1 | 2 | 3;
  unlockLevel: number;
};

export type CsvEnemy = {
  enemyId: number;
  name: string;
  maxHp: number;
  atk: number;
  def: number;
  skillIds: [number, number, number];
  actionCountMax: number;
  imgBoss: string;
};

function mapElement(raw: string): Element {
  switch (raw.toLowerCase()) {
    case "fire":
      return "fire";
    case "water":
      return "water";
    case "earth":
      return "wind";
    default:
      return "light";
  }
}

export const CSV_SKILLS: CsvSkill[] = [
  { skillId: 1, name: "일반 공격", trigger: "Normal", target: "Enemy", powerMultiplier: 1, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 15, sndCast: "-", sndHit: "-", description: "적에게 공격력의 {0}% 피해를 줍니다." },
  { skillId: 5001, name: "스타 버스트", trigger: "Active", target: "Enemy", powerMultiplier: 4.5, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 20, sndCast: "-", sndHit: "-", description: "눈부신 빛으로 적에게 {0}% 피해를 입힙니다." },
  { skillId: 5002, name: "아이시클 소드", trigger: "Active", target: "Enemy", powerMultiplier: 3.5, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 12, sndCast: "-", sndHit: "-", description: "얼음 칼날을 소환해 {0}% 피해를 줍니다." },
  { skillId: 5003, name: "메테오 스웜", trigger: "Active", target: "Enemy", powerMultiplier: 5, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 18, sndCast: "-", sndHit: "-", description: "하늘에서 운석을 떨궈 {0}% 대미지를 줍니다." },
  { skillId: 5004, name: "그랜드 스매시", trigger: "BigBlock", target: "Enemy", powerMultiplier: 2.5, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 10, sndCast: "-", sndHit: "-", description: "거대 블록의 힘으로 적을 내리쳐 {0}% 피해를 줍니다." },
  { skillId: 5005, name: "썬더 볼트", trigger: "Active", target: "Enemy", powerMultiplier: 4.2, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 25, sndCast: "-", sndHit: "-", description: "강력한 낙뢰를 떨어뜨려 {0}% 피해를 입힙니다." },
  { skillId: 5006, name: "거대 불꽃", trigger: "BigBlock", target: "Enemy", powerMultiplier: 3.2, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 15, sndCast: "-", sndHit: "-", description: "폭발하는 화염으로 적에게 {0}% 피해를 줍니다." },
  { skillId: 9001, name: "락 다운", trigger: "BossAction", target: "Player", powerMultiplier: 1, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 10, sndCast: "-", sndHit: "-", description: "데이터 장벽을 생성해 랜덤한 위치에 바위를 3개 소환합니다." },
  { skillId: 9002, name: "에너지 드레인", trigger: "BossAction", target: "Player", powerMultiplier: 1.5, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 15, sndCast: "-", sndHit: "-", description: "아군의 데이터를 흡수하여 피해를 주고 피버 게이지를 감소시킵니다." },
  { skillId: 9003, name: "시스템 리셋", trigger: "BossAction", target: "Player", powerMultiplier: 2, vfxProjectile: "-", vfxHit: "-", projectileSpeed: 12, sndCast: "-", sndHit: "-", description: "퍼즐 판의 모든 코드를 재구성하고 아군 전체를 공격합니다." },
];

export const CSV_UNITS: CsvUnit[] = [
  [1001, "갤럭시 버니", "Light", 18000, 1200, 600, 0.15, 1.5],
  [1002, "아이스 나이트", "Water", 25000, 900, 850, 0.05, 1.5],
  [1003, "파이로 메이지", "Fire", 16000, 1150, 500, 0.1, 1.8],
  [1004, "테라 가디언", "Earth", 30000, 800, 950, 0.05, 1.5],
  [1005, "볼트 어쌔신", "Thunder", 15000, 1250, 450, 0.25, 1.6],
  [1006, "아쿠아 서머너", "Water", 20000, 1000, 700, 0.05, 1.5],
  [1007, "이그니스 워리어", "Fire", 22000, 1100, 750, 0.1, 1.5],
  [1008, "리프 드루이드", "Earth", 28000, 850, 800, 0.05, 1.5],
  [1009, "스파크 헌터", "Thunder", 17000, 1180, 550, 0.15, 1.7],
  [1010, "루나 섀도우", "Dark", 19000, 1050, 650, 0.1, 1.5],
  [1011, "솔라 빔", "Light", 21000, 1120, 680, 0.08, 1.6],
  [1012, "프로스트 바이트", "Water", 24000, 950, 820, 0.05, 1.5],
  [1013, "마그마 자이언트", "Fire", 27000, 1000, 900, 0.05, 1.5],
  [1014, "가이아 골렘", "Earth", 32000, 750, 1000, 0.02, 1.5],
  [1015, "라이트닝 스트라이커", "Thunder", 16500, 1220, 500, 0.2, 1.8],
  [1016, "블러드 위치", "Dark", 18500, 1100, 580, 0.12, 1.7],
  [1017, "세인트 아처", "Light", 20000, 1150, 620, 0.15, 1.6],
  [1018, "타이드 오라클", "Water", 23000, 980, 780, 0.05, 1.5],
  [1019, "불칸 대장장이", "Fire", 25000, 1050, 800, 0.07, 1.6],
  [1020, "다크 크루세이더", "Dark", 26000, 1020, 850, 0.05, 1.5],
].map(([unitId, name, elementRaw, maxHp, atk, def, critRate, critDmg]) => ({
  unitId: unitId as number,
  name: name as string,
  elementRaw: elementRaw as string,
  element: mapElement(elementRaw as string),
  maxHp: maxHp as number,
  atk: atk as number,
  def: def as number,
  critRate: critRate as number,
  critDmg: critDmg as number,
  imgFull: "",
  imgThumb: "",
}));

export const CSV_UNIT_SKILL_LINKS: CsvUnitSkillLink[] = [
  [1, 1001, 1, 1, 1], [2, 1001, 5001, 2, 1], [3, 1001, 5006, 3, 1],
  [4, 1002, 1, 1, 1], [5, 1002, 5002, 2, 1], [6, 1002, 5004, 3, 1],
  [7, 1003, 1, 1, 1], [8, 1003, 5003, 2, 1], [9, 1003, 5006, 3, 1],
  [10, 1004, 1, 1, 1], [11, 1004, 5002, 2, 1], [12, 1004, 5004, 3, 1],
  [13, 1005, 1, 1, 1], [14, 1005, 5005, 2, 1], [15, 1005, 5006, 3, 1],
  [16, 1006, 1, 1, 1], [17, 1006, 5002, 2, 1], [18, 1006, 5004, 3, 1],
  [19, 1007, 1, 1, 1], [20, 1007, 5003, 2, 1], [21, 1007, 5006, 3, 1],
  [22, 1008, 1, 1, 1], [23, 1008, 5002, 2, 1], [24, 1008, 5004, 3, 1],
  [25, 1009, 1, 1, 1], [26, 1009, 5005, 2, 1], [27, 1009, 5006, 3, 1],
  [28, 1010, 1, 1, 1], [29, 1010, 5001, 2, 1], [30, 1010, 5006, 3, 1],
  [31, 1011, 1, 1, 1], [32, 1011, 5001, 2, 1], [33, 1011, 5006, 3, 1],
  [34, 1012, 1, 1, 1], [35, 1012, 5002, 2, 1], [36, 1012, 5004, 3, 1],
  [37, 1013, 1, 1, 1], [38, 1013, 5003, 2, 1], [39, 1013, 5006, 3, 1],
  [40, 1014, 1, 1, 1], [41, 1014, 5002, 2, 1], [42, 1014, 5004, 3, 1],
  [43, 1015, 1, 1, 1], [44, 1015, 5005, 2, 1], [45, 1015, 5006, 3, 1],
  [46, 1016, 1, 1, 1], [47, 1016, 5001, 2, 1], [48, 1016, 5006, 3, 1],
  [49, 1017, 1, 1, 1], [50, 1017, 5001, 2, 1], [51, 1017, 5006, 3, 1],
  [52, 1018, 1, 1, 1], [53, 1018, 5002, 2, 1], [54, 1018, 5004, 3, 1],
  [55, 1019, 1, 1, 1], [56, 1019, 5003, 2, 1], [57, 1019, 5006, 3, 1],
  [58, 1020, 1, 1, 1], [59, 1020, 5001, 2, 1], [60, 1020, 5006, 3, 1],
].map(([linkId, unitId, skillId, slotIndex, unlockLevel]) => ({
  linkId: linkId as number,
  unitId: unitId as number,
  skillId: skillId as number,
  slotIndex: slotIndex as 1 | 2 | 3,
  unlockLevel: unlockLevel as number,
}));

export const CSV_ENEMIES: CsvEnemy[] = [
  { enemyId: 2001, name: "튜토리얼 큐브", maxHp: 300000, atk: 2500, def: 400, skillIds: [9001, 9002, 9003], actionCountMax: 3, imgBoss: "" },
];

export function getSkillById(skillId: number): CsvSkill | undefined {
  return CSV_SKILLS.find((s) => s.skillId === skillId);
}

export function formatSkillDescription(skill: CsvSkill): string {
  return skill.description.replace("{0}", String(Math.round(skill.powerMultiplier * 100)));
}

export function getUnitSkillsByLink(unitId: number): { normal?: CsvSkill; slot2?: CsvSkill; bigBlock?: CsvSkill } {
  const links = CSV_UNIT_SKILL_LINKS.filter((l) => l.unitId === unitId);
  return {
    normal: getSkillById(links.find((l) => l.slotIndex === 1)?.skillId ?? -1),
    slot2: getSkillById(links.find((l) => l.slotIndex === 2)?.skillId ?? -1),
    bigBlock: getSkillById(links.find((l) => l.slotIndex === 3)?.skillId ?? -1),
  };
}
