export type UnitGrade = "R" | "SR" | "SSR";

export type UnitData = {
  id: string;
  name: string;
  grade: UnitGrade;
  element: "fire" | "water" | "wind" | "light";
  color: string;
};

const GRADE_ORDER: UnitGrade[] = ["SSR", "SR", "R"];

const gradePalette: Record<UnitGrade, string> = {
  R: "#64748B",
  SR: "#7C3AED",
  SSR: "#F59E0B",
};

const elementByIndex = ["fire", "water", "wind", "light"] as const;

function makeUnits(prefix: string, count: number, grade: UnitGrade, offset: number): UnitData[] {
  return Array.from({ length: count }, (_, i) => {
    const idx = i + 1;
    const element = elementByIndex[(i + offset) % elementByIndex.length];
    return {
      id: `${grade.toLowerCase()}-${idx}`,
      name: `${prefix} ${idx}`,
      grade,
      element,
      color: gradePalette[grade],
    };
  });
}

export const UNIT_POOL: UnitData[] = [
  ...makeUnits("Legend", 8, "SSR", 0),
  ...makeUnits("Elite", 14, "SR", 1),
  ...makeUnits("Soldier", 28, "R", 2),
];

export const SUMMON_COST_SINGLE = 160;
export const SUMMON_COST_TEN = 1600;

export function getGradeWeight(grade: UnitGrade): number {
  switch (grade) {
    case "SSR":
      return 5;
    case "SR":
      return 20;
    default:
      return 75;
  }
}

export function sortByGradeThenName(a: UnitData, b: UnitData): number {
  const ga = GRADE_ORDER.indexOf(a.grade);
  const gb = GRADE_ORDER.indexOf(b.grade);
  if (ga !== gb) return ga - gb;
  return a.name.localeCompare(b.name);
}
