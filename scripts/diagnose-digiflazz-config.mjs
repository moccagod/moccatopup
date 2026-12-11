import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const file = readFileSync(".env.local", "utf8");
const configured = parseEnv(file);
const username = process.env.DIGIFLAZZ_USERNAME ?? "";
const key = process.env.DIGIFLAZZ_API_KEY ?? "";
const count = name => [...file.matchAll(new RegExp(`^${name}=`, "gm"))].length;
const shape = value => ({
  present: value.length > 0,
  length: value.length,
  trimmed: value === value.trim(),
  printableAscii: /^[\x21-\x7e]+$/.test(value),
  containsWhitespace: /\s/.test(value),
  wrappedInQuotes: /^['"]|['"]$/.test(value),
});

console.log(JSON.stringify({
  username: shape(username),
  productionKey: shape(key),
  definitions: {
    username: count("DIGIFLAZZ_USERNAME"),
    productionKey: count("DIGIFLAZZ_API_KEY"),
  },
  effectiveValuesMatchFile: {
    username: username === configured.DIGIFLAZZ_USERNAME,
    productionKey: key === configured.DIGIFLAZZ_API_KEY,
  },
  modes: {
    midtransSandbox: process.env.MIDTRANS_IS_PRODUCTION === "false",
    digiflazzProduction: process.env.DIGIFLAZZ_TESTING === "false",
  },
}));
