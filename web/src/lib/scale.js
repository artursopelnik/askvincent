// Position auf der Skala in Prozent. Die drei Zonen sind optisch gleichmäßig verteilt:
// 0 bis 70 belegt die erste Hälfte, 70 bis 90 ein Viertel, 90 bis 100 das letzte Viertel.
export function scalePos(v) {
  if (v <= 70) return (v / 70) * 50;
  if (v <= 90) return 50 + ((v - 70) / 20) * 25;
  return 75 + ((v - 90) / 10) * 25;
}
