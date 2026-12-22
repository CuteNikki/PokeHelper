/** Seconds as a video's time, like 0:07 or 1:30. */
export function videoTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
