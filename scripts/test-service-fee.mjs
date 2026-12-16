import assert from "node:assert/strict";
import { serviceFee } from "../src/lib/service-fee.ts";

assert.equal(serviceFee(1), 1_000);
assert.equal(serviceFee(99_999), 1_000);
assert.equal(serviceFee(100_000), 1_000);
assert.equal(serviceFee(100_001), 1_001);
assert.equal(serviceFee(123_456), 1_235);
assert.throws(() => serviceFee(0));
assert.throws(() => serviceFee(1.5));
console.log("Biaya layanan: batas Rp100.000 dan pembulatan rupiah lulus");
