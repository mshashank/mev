import { LOG_LEVEL } from "../config/index.js";

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 } as const;
const minLevel = LEVELS[(LOG_LEVEL as keyof typeof LEVELS) ?? "info"] ?? 1;

const C = {
  reset: "\x1b[0m", dim: "\x1b[2m", bold: "\x1b[1m",
  green: "\x1b[32m", yellow: "\x1b[33m", red: "\x1b[31m",
  cyan: "\x1b[36m", magenta: "\x1b[35m",
};

function stamp(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 23);
}

function emit(level: keyof typeof LEVELS, tag: string, msg: string, data?: unknown): void {
  if (LEVELS[level] < minLevel) return;
  const col = level === "error" ? C.red : level === "warn" ? C.yellow : level === "debug" ? C.cyan : C.green;
  const line = `${C.dim}${stamp()}${C.reset} ${col}${C.bold}[${level.toUpperCase().padEnd(5)}]${C.reset} ${C.dim}[${tag}]${C.reset} ${msg}`;
  const out  = level === "error" ? console.error : console.log;
  out(line, data !== undefined ? data : "");
}

export const logger = {
  debug:  (tag: string, msg: string, data?: unknown) => emit("debug", tag, msg, data),
  info:   (tag: string, msg: string, data?: unknown) => emit("info",  tag, msg, data),
  warn:   (tag: string, msg: string, data?: unknown) => emit("warn",  tag, msg, data),
  error:  (tag: string, msg: string, data?: unknown) => emit("error", tag, msg, data),
  profit: (msg: string) => console.log(`${C.magenta}${C.bold}[PROFIT] ${msg}${C.reset}`),
  banner: (lines: string[]) => {
    const w = Math.max(...lines.map(l => l.length)) + 4;
    const bar = "=".repeat(w);
    console.log(`\n${C.cyan}${C.bold}${bar}`);
    for (const l of lines) console.log(`  ${l}`);
    console.log(`${bar}${C.reset}\n`);
  },
};
