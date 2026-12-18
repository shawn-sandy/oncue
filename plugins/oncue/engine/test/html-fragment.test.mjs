// @ts-check
/**
 * The html beat's markup is parsed and checked against an allowlist, then written back out from the same tokens.
 * These tests pin the tokenizer to the browser's reading where an attacker would want them to differ: attribute
 * separators, quotes, comments, and markup the browser reads in another mode.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fragment from "../dist/html-fragment.js";

/** @type {import("../dist/html-fragment.js").FragmentRules} */
const rules = { style: (v) => (/url\(/i.test(v) ? "no url()" : undefined) };
/** @param {string} html */
const check = (html) => fragment.checkFragment(html, rules);
/** @param {string} html */
const out = (html) => fragment.serializeFragment(check(html));

/** @param {string} html */
const attrsOf = (html) => {
  const t = fragment.parseFragment(html).find((x) => x.type === "start");
  assert.ok(t && t.type === "start");
  return t.attrs.map((a) => `${a.name}=${a.value}`);
};

test("attributes split where the browser splits them", () => {
  assert.deepEqual(attrsOf(`<svg/onload=x()>`), ["onload=x()"]);
  assert.deepEqual(attrsOf(`<svg//onload=x()>`), ["onload=x()"]);
  assert.deepEqual(attrsOf(`<p title="a"onclick="x()">`), ["title=a", "onclick=x()"]);
  assert.deepEqual(attrsOf(`<p title='a'/onclick=x()>`), ["title=a", "onclick=x()"]);
  assert.deepEqual(attrsOf(`<p\fONCLICK\n=\tx()>`), ["onclick=x()"]);
  assert.deepEqual(attrsOf(`<p title=a/onclick=x()>`), ["title=a/onclick=x()"], "an unquoted value runs to whitespace or >");
  assert.deepEqual(attrsOf(`<p "onclick=x()>`), [`"onclick=x()`], "a quote is part of an attribute name");
  assert.deepEqual(attrsOf(`<p ==x>`), ["==x"]);
  assert.deepEqual(attrsOf(`<p a b= c>`), ["a=", "b=c"]);
});

for (const [name, html] of /** @type {[string, string][]} */ ([
  ["a slash-delimited handler", `<svg/onload=x()></svg>`],
  ["a double-slash handler", `<svg//onload=x()></svg>`],
  ["a handler after a closing quote", `<p title="a"onclick="x()">a</p>`],
  ["a handler after a quote and slash", `<p title='a'/onclick=x()>a</p>`],
  ["a handler after a form feed, uppercase", `<p\fONCLICK=x()>a</p>`],
  ["a handler after a newline", `<img\nsrc="logo.png"\nonerror=x()>`],
  ["a handler on a closing slash img", `<img/src="logo.png"/onerror=x()>`],
  ["a script", `<script>x()</script>`],
  ["an svg script", `<svg><script>x()</script></svg>`],
  ["a style element", `<style>*{}</style>`],
  ["an iframe srcdoc", `<iframe srcdoc="x"></iframe>`],
  ["an object", `<object data="data:text/html,x"></object>`],
  ["a link", `<a href="#x">x</a>`],
  ["an svg animate on href", `<svg><animate attributeName="href" to="#x"/></svg>`],
  ["an svg set", `<svg><set attributeName="fill" to="red"/></svg>`],
  ["math", `<math><mi>x</mi></math>`],
  ["a noscript", `<noscript><p title="</noscript><img src=x onerror=x()>"></p></noscript>`],
  ["a textarea", `<textarea><img src=x onerror=x()></textarea>`],
  ["a template", `<template><p>x</p></template>`],
  ["a form button", `<button formaction="data:,">x</button>`],
  ["a srcset", `<img src="logo.png" srcset="data:image/png, 1x">`],
  ["a srcset with an entity-encoded remote entry", `<img src="logo.png" srcset="data:image/png, 1w, https:&#47;&#47;x.test/a.png 4000w" sizes="100vw">`],
  ["a srcset with a backslash remote entry", `<img src="logo.png" srcset="data:image/png, 1x, https:\\\\x.test\\a.png 2x">`],
  ["a src on a dotless host", `<img src="//localhost:8080/a.png">`],
  ["an entity-encoded remote src", `<img src="https:&#47;&#47;x.test/a.png">`],
  ["a data:text src", `<img src="data:text/html,x">`],
  ["a remote image href", `<svg><image href="https://x.test/a.png"/></svg>`],
  ["a backslash image href", `<svg><image href="https:\\\\x.test\\a.png"/></svg>`],
  ["a file use href", `<svg><use href="file:///etc/hosts#a"/></svg>`],
  ["an href on a div", `<div href="#a">x</div>`],
  ["a remote url() in fill", `<svg><path fill="url(https://x.test/a.svg#g)"/></svg>`],
  ["an entity-hidden url() in fill", `<svg><path fill="u&#114;l(x.svg#g)"/></svg>`],
  ["an escaped url() in a mask", `<svg><g mask="\\75rl(x.svg#m)"/></svg>`],
  ["an unknown xmlns", `<svg xmlns="https://x.test/ns"></svg>`],
  ["an inline style url() (rules hook)", `<p style="background:url(x.png)">a</p>`],
  ["CDATA", `<svg><![CDATA[<img src=x onerror=x()>]]></svg>`],
  ["a doctype", `<!DOCTYPE html><p>a</p>`],
  ["a processing instruction", `<?xml version="1.0"?><p>a</p>`],
  ["a bogus closing tag", `</ p><img src=x onerror=x()>`],
  ["a tag cut off at the end", `<p class="a`],
  ["an unclosed quote", `<p title="a>b</p>`],
  ["an unclosed comment", `<p>a</p><!-- x`],
  ["a NUL", `<p>a\u0000</p>`],
])) {
  test(`refuses ${name}`, () => assert.throws(() => check(html), fragment.FragmentError));
}

test("allows layout, text, tables and static SVG, including the xmlns an exported SVG carries", () => {
  assert.doesNotThrow(() => check(`
    <div class="wrap" id="w" data-fx="up" data-cue="big" aria-label="Big"><h2>Big &amp; bold</h2>
      <p>Visit https://example.com, where a < b.</p>
      <img src="logo.png" alt="logo"><img src="data:image/png;base64,AAAA" alt="">
      <table><tr><th scope="col">A</th><td colspan="2">B</td></tr></table>
      <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10">
        <defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs>
        <path d="M0 0L10 10" fill="url(#g)" stroke="currentColor" stroke-width="2"/>
        <use href="#g"/><use xlink:href="#g"/><image href="data:image/png;base64,AAAA" width="4" height="4"/>
      </svg>
      <!-- a note --><!----><!-->
    </div>`));
});

test("comments end where the browser ends them", () => {
  assert.equal(out(`<p>a<!-->b</p>`), "<p>ab</p>");
  assert.equal(out(`<p>a<!--->b</p>`), "<p>ab</p>");
  assert.equal(out(`<p>a<!-- x --!>b</p>`), "<p>ab</p>");
  assert.equal(out(`<p>a<!-- x --->b</p>`), "<p>ab</p>");
  assert.throws(() => check(`<p>a<!-- x --!><img src=x onerror=x()></p>`), fragment.FragmentError, "markup after a --!> close is still checked");
});

test("a dropped comment can't join two text runs into a tag", () => {
  const html = out(`<p><<!---->img src=x onerror=x()></p>`);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img src=x onerror=x\(\)>/);
});

test("the serializer double-quotes every attribute and keeps character references for the browser to decode", () => {
  assert.equal(out(`<P Title='say "hi"' class=a hidden>x</P>`), `<p title="say &quot;hi&quot;" class="a" hidden>x</p>`);
  assert.equal(out(`<p title="a&amp;b">x</p>`), `<p title="a&amp;b">x</p>`);
  assert.equal(out(`<svg><path d="M0 0"/></svg>`), `<svg><path d="M0 0"/></svg>`);
});

test("the text hook sees text runs only, never attribute values", () => {
  const html = fragment.serializeFragment(check(`<p title="{{x}}">{{x}}</p>`), (t) => t.replace("{{x}}", "<b>X</b>"));
  assert.equal(html, `<p title="{{x}}"><b>X</b></p>`);
});
