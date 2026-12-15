import { readFileSync } from "node:fs";
import type { DadosJson } from "@/lib/cotacao/fonte-json";

/** Cópia nova a cada chamada, para um teste poder alterar sem afetar os outros. */
export function lerDados(): DadosJson {
  return JSON.parse(readFileSync(new URL("../docs/dados.json", import.meta.url), "utf8"));
}
