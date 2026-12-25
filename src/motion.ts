export const rates = [10, 15, 20, 30, 60, 90, 120, 144, 165, 240];
// Import aliases for existing .nexuswall files only.
export const landscapes = [
  "Aurora",
  "Afterglow",
  "Silk",
  "Orbit",
  "Eclipse",
  "Solstice",
  "Rain",
  "Fireflies",
  "Snow",
  "Lagoon",
  "Emberfall",
  "Cosmos",
  "Tide",
  "Dunes",
  "Pulse",
] as const;
export function nextFrame(now: number, deadline: number, fps: number) {
  const step = 1000 / fps;
  if (now + 0.9 < deadline) return null;
  return deadline === 0 || now - deadline > step ? now + step : deadline + step;
}
