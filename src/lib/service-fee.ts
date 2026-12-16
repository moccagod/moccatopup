export function serviceFee(subtotal: number, method?: string) {
  if (!Number.isSafeInteger(subtotal) || subtotal < 1) throw new Error("Subtotal tidak valid");
  return subtotal <= 100_000 ? 1_000 : Math.ceil(subtotal * (method === "doku" ? 0.007 : 0.01));
}
