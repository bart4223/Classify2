import { test } from "node:test";
import assert from "node:assert/strict";
import { parseXml, XmlError } from "../src/core/index.ts";

test("reads nested elements, text and lines", () => {
  const root = parseXml("<a>\n  <b>one</b>\n  <c><d>two</d></c>\n</a>");
  assert.equal(root.name, "a");
  assert.deepEqual(root.children.map((c) => c.name), ["b", "c"]);
  assert.equal(root.children[0].text, "one");
  assert.equal(root.children[1].children[0].text, "two");
  assert.equal(root.children[0].line, 2);
  assert.equal(root.children[1].children[0].line, 3);
});

test("accepts declaration, comments, BOM, CRLF, DOCTYPE and trailing comment", () => {
  const xml = '﻿<?xml version="1.0"?>\r\n<!-- first -->\r\n<!DOCTYPE a>\r\n<a><!-- inside --><b>x</b></a>\r\n<!-- end -->\r\n';
  const root = parseXml(xml);
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].text, "x");
});

test("attributes, self-closing tags and CDATA", () => {
  const root = parseXml(`<a one="1" two='2'><b/><c x = "y"></c><d><![CDATA[<raw> & text]]></d></a>`);
  assert.deepEqual(root.attributes, { one: "1", two: "2" });
  assert.equal(root.children.length, 3);
  assert.deepEqual(root.children[1].attributes, { x: "y" });
  assert.equal(root.children[2].text, "<raw> & text");
});

test("entities and character references", () => {
  const root = parseXml("<a>&lt;&gt;&amp;&quot;&apos; &#65;&#x42; &#x1F600;</a>");
  assert.equal(root.text, `<>&"' AB \u{1F600}`);
});

test("errors name the line", () => {
  const bad = (xml: string, re: RegExp, line: number) => {
    assert.throws(
      () => parseXml(xml),
      (e: unknown) => e instanceof XmlError && re.test(e.message) && e.line === line,
      xml,
    );
  };
  bad("", /empty/, 1);
  bad("just text", /Text before/, 1);
  bad("<a>\n<b>\n</a>", /Expected <\/b> but found <\/a>/, 3);
  bad("<a>\n<b></b>", /Missing closing tag <\/a>/, 1);
  bad("<a></a>\n<b/>", /Content after the root/, 2);
  bad("<a>&nope;</a>", /Unknown entity &nope;/, 1);
  bad("<a>fish & chips</a>", /Stray "&"/, 1);
  bad("<a x=1></a>", /Quoted value/, 1);
  bad("<a><!-- open </a>", /Unterminated comment/, 1);
  bad("<a><![CDATA[ open </a>", /Unterminated CDATA/, 1);
  bad('<!DOCTYPE a [<!ENTITY x "y">]><a/>', /internal subset/, 1);
  bad("<a>&#xD800;</a>", /Invalid character reference/, 1);
});

test("very deep nesting is refused instead of crashing", () => {
  const deep = "<a>".repeat(500) + "</a>".repeat(500);
  assert.throws(() => parseXml(deep), /nested too deeply/);
});
