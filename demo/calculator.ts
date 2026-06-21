/**
 * A simple calculator function with an intentional bug.
 * It fails to handle division by zero properly, and instead
 * of throwing an explicit error, it returns Infinity, which
 * might break downstream systems.
 */
export function divide(a: number, b: number): number {
  return a / b;
}
