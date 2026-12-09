export function secondsToRadians(seconds: number): number {
  return -(seconds / 3600) * (2 * Math.PI);
}