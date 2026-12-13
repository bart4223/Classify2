// The small console: commands come from ONE table; parsing, help and completion all read that table.

export type CommandDef<C> = {
  name: string;
  /** Argument syntax for the help text, e.g. "<n>" or "[bar|point]". Empty for none. */
  usage: string;
  help: string;
  /** Minimum and maximum number of arguments (default 0). */
  min?: number;
  max?: number;
  /** Candidates for the argument at the given position (0 = first argument). */
  complete?: (ctx: C, index: number, args: string[]) => string[];
  /** Returns the text to show. Throwing an Error reports it as a failure. */
  run: (ctx: C, args: string[]) => string;
};

export type ExecResult = { ok: boolean; text: string };
export type Completion = { line: string; options: string[] };

/** Splits a command line into words. Double quotes keep spaces inside one word. */
export function tokenize(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inWord = false;
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') {
      quoted = !quoted;
      inWord = true;
    } else if (!quoted && /\s/.test(ch)) {
      if (inWord) out.push(cur);
      cur = "";
      inWord = false;
    } else {
      cur += ch;
      inWord = true;
    }
  }
  if (inWord) out.push(cur);
  return out;
}

export function commonPrefix(words: string[]): string {
  if (words.length === 0) return "";
  let p = words[0];
  for (const w of words) {
    let i = 0;
    while (i < p.length && i < w.length && p[i].toLowerCase() === w[i].toLowerCase()) i++;
    p = p.slice(0, i);
  }
  return p;
}

export class CommandTable<C> {
  private readonly defs: CommandDef<C>[];

  constructor(defs: CommandDef<C>[]) {
    const names = new Set<string>();
    for (const d of defs) {
      if (!/^[a-z][a-z0-9-]*$/.test(d.name)) throw new Error(`Bad command name: ${d.name}`);
      if (names.has(d.name)) throw new Error(`Double command: ${d.name}`);
      names.add(d.name);
    }
    this.defs = [...defs].sort((a, b) => a.name.localeCompare(b.name));
  }

  get names(): string[] {
    return this.defs.map((d) => d.name);
  }

  find(name: string): CommandDef<C> | undefined {
    return this.defs.find((d) => d.name === name.toLowerCase());
  }

  /** Exact name, or a unique abbreviation. */
  private resolve(word: string): { def?: CommandDef<C>; error?: string } {
    const w = word.toLowerCase();
    const exact = this.find(w);
    if (exact) return { def: exact };
    const hits = this.defs.filter((d) => d.name.startsWith(w));
    if (hits.length === 1) return { def: hits[0] };
    if (hits.length === 0) return { error: `Unknown command "${word}". Type help.` };
    return { error: `"${word}" is ambiguous: ${hits.map((d) => d.name).join(", ")}` };
  }

  /** The help text, generated from the table. */
  helpText(name?: string): string {
    if (name) {
      const { def, error } = this.resolve(name);
      if (!def) throw new Error(error);
      return `${def.name}${def.usage ? " " + def.usage : ""}\n  ${def.help}`;
    }
    const left = this.defs.map((d) => (d.usage ? `${d.name} ${d.usage}` : d.name));
    const w = Math.max(...left.map((l) => l.length));
    return this.defs.map((d, i) => `${left[i].padEnd(w + 2)}${d.help}`).join("\n");
  }

  execute(ctx: C, line: string): ExecResult {
    const words = tokenize(line);
    if (words.length === 0) return { ok: true, text: "" };
    const { def, error } = this.resolve(words[0]);
    if (!def) return { ok: false, text: error ?? "Unknown command." };
    const args = words.slice(1);
    const min = def.min ?? 0;
    const max = def.max ?? min;
    if (args.length < min || args.length > max) {
      return { ok: false, text: `Usage: ${def.name}${def.usage ? " " + def.usage : ""}` };
    }
    try {
      return { ok: true, text: def.run(ctx, args) };
    } catch (e) {
      return { ok: false, text: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Completes the last word of the line. More than one candidate: the common part and the list. */
  complete(ctx: C, line: string): Completion {
    const endsWithSpace = /\s$/.test(line);
    const words = tokenize(line);
    const index = endsWithSpace ? words.length : Math.max(0, words.length - 1);
    const partial = endsWithSpace ? "" : (words[index] ?? "");
    let candidates: string[] = [];
    if (index === 0) {
      candidates = this.names;
    } else {
      const { def } = this.resolve(words[0]);
      candidates = def?.complete?.(ctx, index - 1, words.slice(1, index)) ?? [];
    }
    const hits = candidates.filter((c) => c.toLowerCase().startsWith(partial.toLowerCase()));
    if (hits.length === 0) return { line, options: [] };
    const prefix = commonPrefix(hits);
    const head = words.slice(0, index).map(quoteWord).join(" ");
    const word = hits.length === 1 ? hits[0] : prefix;
    const rest = hits.length === 1 ? " " : "";
    const done = (head ? head + " " : "") + quoteWord(word) + rest;
    return { line: done, options: hits.length > 1 ? hits : [] };
  }
}

function quoteWord(w: string): string {
  return /\s/.test(w) ? `"${w}"` : w;
}

/** Keeps the last entered lines, newest last, without immediate repeats. */
export class CommandHistory {
  private readonly lines: string[] = [];
  private readonly limit: number;
  private pos = 0;
  constructor(limit = 100) {
    this.limit = limit;
  }
  add(line: string): void {
    const t = line.trim();
    if (t && this.lines[this.lines.length - 1] !== t) this.lines.push(t);
    if (this.lines.length > this.limit) this.lines.shift();
    this.pos = this.lines.length;
  }
  /** Older line (stays on the oldest), or undefined when there is none. */
  older(): string | undefined {
    if (this.lines.length === 0) return undefined;
    if (this.pos > 0) this.pos--;
    return this.lines[this.pos];
  }
  /** Newer line, or "" after the newest. */
  newer(): string {
    if (this.pos >= this.lines.length) return "";
    this.pos++;
    return this.lines[this.pos] ?? "";
  }
}
