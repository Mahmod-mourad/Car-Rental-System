/** The values the car forms store. Shown through `enums.color.<value>`. */
export const CAR_COLORS = ["White", "Black", "Grey", "Silver", "Red", "Blue", "Green", "Gold"] as const
export type CarColor = (typeof CAR_COLORS)[number]

// The forms used to save the Arabic word itself, so existing rows still hold it.
const LEGACY: Record<string, CarColor> = {
  أبيض: "White",
  أسود: "Black",
  رمادي: "Grey",
  فضي: "Silver",
  أحمر: "Red",
  أزرق: "Blue",
  أخضر: "Green",
  ذهبي: "Gold",
}

export function normalizeColor(color: string): string {
  return LEGACY[color] ?? color
}
