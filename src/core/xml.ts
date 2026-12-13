// A small XML reader for the configuration files. It needs no DOM, so it works in node
// (tests) and in the browser the same way.
//
// Supported: XML declaration, comments, processing instructions, CDATA, attributes,
// self-closing tags, the five named entities and numeric character references.
// Not supported: DOCTYPE with an internal subset (no custom entities), namespaces.

export type XmlElement = {
  name: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  /** All text directly inside the element (not inside children), decoded, not trimmed. */
  text: string;
  line: number;
};

export class XmlError extends Error {
  readonly line: number;
  constructor(message: string, line: number) {
    super(`${message} (line ${line})`);
    this.name = "XmlError";
    this.line = line;
  }
}

const MAX_DEPTH = 100;
const NAME = /[A-Za-z_][A-Za-z0-9_.:-]*/y;
const NAMED: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

export function parseXml(input: string): XmlElement {
  const src = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  let pos = 0;

  const lineAt = (p: number): number => {
    let n = 1;
    for (let i = 0; i < p && i < src.length; i++) if (src.charCodeAt(i) === 10) n++;
    return n;
  };
  const fail = (message: string, p = pos): never => {
    throw new XmlError(message, lineAt(p));
  };
  const skipSpace = (): void => {
    while (pos < src.length && /\s/.test(src[pos])) pos++;
  };
  const skipPast = (end: string, what: string): void => {
    const at = src.indexOf(end, pos);
    if (at < 0) fail(`Unterminated ${what}`);
    pos = at + end.length;
  };

  // comments, processing instructions (<?xml ...?>) and a plain DOCTYPE outside of the root
  const skipMisc = (): void => {
    for (;;) {
      skipSpace();
      if (src.startsWith("<!--", pos)) {
        pos += 4;
        skipPast("-->", "comment");
      } else if (src.startsWith("<?", pos)) {
        pos += 2;
        skipPast("?>", "processing instruction");
      } else if (src.startsWith("<!DOCTYPE", pos)) {
        const close = src.indexOf(">", pos);
        const open = src.indexOf("[", pos);
        if (close < 0) fail("Unterminated DOCTYPE");
        if (open >= 0 && open < close) fail("A DOCTYPE with an internal subset is not supported");
        pos = close + 1;
      } else return;
    }
  };

  const decode = (raw: string, at: number): string => {
    if (!raw.includes("&")) return raw;
    return raw.replace(/&([^;&\s]*);?/g, (all, body: string) => {
      if (!all.endsWith(";")) return fail(`Stray "&" (write &amp;)`, at);
      if (body in NAMED) return NAMED[body];
      const num = /^#(?:x([0-9a-fA-F]+)|([0-9]+))$/.exec(body);
      if (num) {
        const code = num[1] ? parseInt(num[1], 16) : parseInt(num[2], 10);
        if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return fail(`Invalid character reference ${all}`, at);
        return String.fromCodePoint(code);
      }
      return fail(`Unknown entity ${all}`, at);
    });
  };

  const readName = (): string => {
    NAME.lastIndex = pos;
    const m = NAME.exec(src);
    if (!m) return fail("Element name expected");
    pos += m[0].length;
    return m[0];
  };

  function element(depth: number): XmlElement {
    if (depth > MAX_DEPTH) fail("Elements are nested too deeply");
    const start = pos;
    pos++; // <
    const name = readName();
    const el: XmlElement = { name, attributes: {}, children: [], text: "", line: lineAt(start) };

    for (;;) {
      skipSpace();
      if (src.startsWith("/>", pos)) {
        pos += 2;
        return el;
      }
      if (src[pos] === ">") {
        pos++;
        break;
      }
      if (pos >= src.length) fail(`Missing ">" in <${name}>`, start);
      const attr = readName();
      skipSpace();
      if (src[pos] !== "=") fail(`"=" expected after attribute ${attr}`);
      pos++;
      skipSpace();
      const quote = src[pos];
      if (quote !== '"' && quote !== "'") fail(`Quoted value expected for attribute ${attr}`);
      const end = src.indexOf(quote, pos + 1);
      if (end < 0) fail(`Unterminated value of attribute ${attr}`);
      el.attributes[attr] = decode(src.slice(pos + 1, end), pos);
      pos = end + 1;
    }

    for (;;) {
      const lt = src.indexOf("<", pos);
      if (lt < 0) fail(`Missing closing tag </${name}>`, start);
      if (lt > pos) el.text += decode(src.slice(pos, lt), pos);
      pos = lt;
      if (src.startsWith("</", pos)) {
        pos += 2;
        const closing = readName();
        skipSpace();
        if (src[pos] !== ">") fail(`">" expected in </${closing}>`);
        pos++;
        if (closing !== name) fail(`Expected </${name}> but found </${closing}>`, lt);
        return el;
      }
      if (src.startsWith("<!--", pos)) {
        pos += 4;
        skipPast("-->", "comment");
      } else if (src.startsWith("<![CDATA[", pos)) {
        const from = pos + 9;
        const end = src.indexOf("]]>", from);
        if (end < 0) fail("Unterminated CDATA section");
        el.text += src.slice(from, end);
        pos = end + 3;
      } else if (src.startsWith("<?", pos)) {
        pos += 2;
        skipPast("?>", "processing instruction");
      } else if (src.startsWith("<!", pos)) {
        fail("Unexpected <! inside an element");
      } else {
        el.children.push(element(depth + 1));
      }
    }
  }

  skipMisc();
  if (pos >= src.length) fail("The document is empty");
  if (src[pos] !== "<") fail("Text before the root element");
  const root = element(1);
  skipMisc();
  if (pos < src.length) fail("Content after the root element");
  return root;
}
