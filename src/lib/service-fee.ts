export function serviceFee(subtotal: number, method = "doku") {
  if (!Number.isSafeInteger(subtotal) || subtotal < 1) throw new Error("Subtotal tidak valid");
  if (method !== "doku") return 0;
  return subtotal <= 100_000 ? 1_000 : Math.ceil(subtotal * 0.007);
}
