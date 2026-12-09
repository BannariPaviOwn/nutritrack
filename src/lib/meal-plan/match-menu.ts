import type { MealMenuItem } from "@/lib/types";

function normalizeLabel(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Match free-text chart cell content to a catalog menu item.
 * Prefers exact label match, then longest catalog label contained in the cell.
 */
export function matchMenuItem(
  cellText: string | null | undefined,
  items: MealMenuItem[],
): MealMenuItem | null {
  const raw = cellText?.trim();
  if (!raw || items.length === 0) return null;

  const needle = normalizeLabel(raw);
  const exact = items.find((item) => normalizeLabel(item.label) === needle);
  if (exact) return exact;

  let best: MealMenuItem | null = null;
  let bestLen = 0;
  for (const item of items) {
    const label = normalizeLabel(item.label);
    if (label.length < 3) continue;
    if (needle.includes(label) || label.includes(needle)) {
      if (label.length > bestLen) {
        best = item;
        bestLen = label.length;
      }
    }
  }
  return best;
}

export function menuItemHasRecipe(item: MealMenuItem): boolean {
  return Boolean(
    item.description?.trim() ||
      item.ingredients?.trim() ||
      item.instructions?.trim(),
  );
}
