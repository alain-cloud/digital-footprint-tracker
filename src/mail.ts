export const weights = [30, 25, 20, 15, 10];
export function estimate(values: string[]) {
  const sum = (unknown: boolean) =>
    weights.reduce(
      (n, w, i) =>
        n + (values[i] === "yes" || (unknown && values[i] !== "no") ? w : 0),
      0,
    );
  return [sum(false), sum(true)];
}
