export function serviceFee(subtotal: number) {
  if (!Number.isSafeInteger(subtotal) || subtotal < 1) throw new Error("Subtotal tidak valid");
  return subtotal <= 100_000 ? 1_000 : Math.ceil(subtotal / 100);
}
