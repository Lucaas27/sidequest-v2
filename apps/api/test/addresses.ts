// A new client address each time, from the range kept for benchmarks, so tests that sign in often stay under the
// sign-in limit without switching it off.
let given = 0;
export function nextAddress(): string {
  given++;
  return `198.18.${given >> 8}.${given & 255}`;
}
