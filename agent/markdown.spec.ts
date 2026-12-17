/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2026 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { describe, expect, it } from "vitest";
import { htmlToMarkdown, markdownToHtml } from "./markdown";

// HTML as the description editor (TipTap StarterKit + TextAlign) writes it
describe("htmlToMarkdown", () => {
  it("returns an empty string for an empty description", () => {
    expect(htmlToMarkdown("")).toBe("");
    expect(htmlToMarkdown("<p></p>")).toBe("");
  });

  it("separates paragraphs with a blank line", () => {
    expect(htmlToMarkdown("<p>One</p><p>Two</p>")).toBe("One\n\nTwo");
  });

  it("keeps plain text that predates the editor", () => {
    expect(htmlToMarkdown("Just a note")).toBe("Just a note");
  });

  it("converts headings", () => {
    expect(htmlToMarkdown("<h1>Title</h1><h2>Sub</h2><h3>Small</h3>")).toBe("# Title\n\n## Sub\n\n### Small");
  });

  it("converts bold, italic, strikethrough and inline code", () => {
    expect(htmlToMarkdown("<p><strong>b</strong> <em>i</em> <s>s</s> <code>x()</code></p>")).toBe("**b** *i* ~~s~~ `x()`");
  });

  it("keeps spaces at the edge of a mark outside the markers", () => {
    expect(htmlToMarkdown("<p>a<strong> bold </strong>b</p>")).toBe("a **bold** b");
  });

  it("fences inline code that contains backticks", () => {
    expect(htmlToMarkdown("<p><code>a `b` c</code></p>")).toBe("`` a `b` c ``");
  });

  it("converts bullet and numbered lists, including nested ones", () => {
    expect(
      htmlToMarkdown(
        "<ul><li><p>One</p></li><li><p>Two</p><ol><li><p>Nested</p></li><li><p>Again</p></li></ol></li></ul>",
      ),
    ).toBe("- One\n- Two\n  1. Nested\n  2. Again");
    expect(htmlToMarkdown('<ol start="3"><li><p>Third</p></li></ol>')).toBe("3. Third");
  });

  it("converts code blocks without escaping their content", () => {
    expect(htmlToMarkdown('<pre><code class="language-ts">const a = 1 * 2;\nif (a) {}</code></pre>')).toBe(
      "```ts\nconst a = 1 * 2;\nif (a) {}\n```",
    );
    expect(htmlToMarkdown("<pre><code>```\n</code></pre>")).toBe("````\n```\n````");
  });

  it("converts blockquotes, horizontal rules and line breaks", () => {
    expect(htmlToMarkdown("<blockquote><p>Quoted</p><p>More</p></blockquote>")).toBe("> Quoted\n>\n> More");
    expect(htmlToMarkdown("<p>Above</p><hr><p>Below</p>")).toBe("Above\n\n---\n\nBelow");
    expect(htmlToMarkdown("<p>Line one<br>Line two</p>")).toBe("Line one\\\nLine two");
  });

  it("drops text alignment, which Markdown cannot express", () => {
    expect(htmlToMarkdown('<p style="text-align: center">Centred</p>')).toBe("Centred");
  });

  it("escapes text that would otherwise read as Markdown", () => {
    expect(htmlToMarkdown("<p>2 * 3 and `tick` and a\\b</p>")).toBe("2 \\* 3 and \\`tick\\` and a\\\\b");
    expect(htmlToMarkdown("<p># not a heading</p><p>- not a list</p><p>1. not a list</p>")).toBe(
      "\\# not a heading\n\n\\- not a list\n\n1\\. not a list",
    );
    // Underscores inside words are left alone, as Markdown does not read them as emphasis
    expect(htmlToMarkdown("<p>snake_case and _lead</p>")).toBe("snake_case and \\_lead");
  });

  it("decodes entities and collapses source whitespace", () => {
    expect(htmlToMarkdown("<p>Tom &amp; Jerry   &lt;3\n  ok</p>")).toBe("Tom & Jerry <3 ok");
  });

  it("converts links", () => {
    expect(htmlToMarkdown('<p><a href="https://example.com">site</a></p>')).toBe("[site](https://example.com)");
  });
});

// Markdown from agents, converted to the HTML the description editor stores
describe("markdownToHtml", () => {
  it("returns an empty description for empty Markdown", () => {
    expect(markdownToHtml("")).toBe("");
    expect(markdownToHtml("  \n\n ")).toBe("");
  });

  it("makes paragraphs, and a single newline a line break", () => {
    expect(markdownToHtml("One\n\nTwo")).toBe("<p>One</p><p>Two</p>");
    expect(markdownToHtml("one\nline")).toBe("<p>one<br>line</p>");
  });

  it("makes headings, marks and line breaks", () => {
    expect(markdownToHtml("# Title\n\n### Small")).toBe("<h1>Title</h1><h3>Small</h3>");
    expect(markdownToHtml("**b** *i* _j_ __k__ ~~s~~ `x()`")).toBe(
      "<p><strong>b</strong> <em>i</em> <em>j</em> <strong>k</strong> <s>s</s> <code>x()</code></p>",
    );
    expect(markdownToHtml("Line one\\\nLine two")).toBe("<p>Line one<br>Line two</p>");
    expect(markdownToHtml("Line one  \nLine two")).toBe("<p>Line one<br>Line two</p>");
  });

  it("makes lists as the editor does, with paragraphs inside items", () => {
    expect(markdownToHtml("- One\n- Two\n  1. Nested\n  2. Again")).toBe(
      "<ul><li><p>One</p></li><li><p>Two</p><ol><li><p>Nested</p></li><li><p>Again</p></li></ol></li></ul>",
    );
    expect(markdownToHtml("3. Third\n4. Fourth")).toBe('<ol start="3"><li><p>Third</p></li><li><p>Fourth</p></li></ol>');
    expect(markdownToHtml("* star\n* more")).toBe("<ul><li><p>star</p></li><li><p>more</p></li></ul>");
    // A different bullet starts a new list, as in CommonMark
    expect(markdownToHtml("* star\n+ plus")).toBe("<ul><li><p>star</p></li></ul><ul><li><p>plus</p></li></ul>");
  });

  it("makes code blocks without reading their content as Markdown", () => {
    expect(markdownToHtml("```ts\nconst a = 1 * 2;\n<b>\n```")).toBe(
      '<pre><code class="language-ts">const a = 1 * 2;\n&lt;b&gt;</code></pre>',
    );
  });

  it("makes blockquotes and horizontal rules", () => {
    expect(markdownToHtml("> Quoted\n>\n> More")).toBe("<blockquote><p>Quoted</p><p>More</p></blockquote>");
    expect(markdownToHtml("Above\n\n---\n\nBelow")).toBe("<p>Above</p><hr><p>Below</p>");
  });

  it("keeps HTML in the text as text, never as markup", () => {
    expect(markdownToHtml('<img src=x onerror="alert(1)"> & co')).toBe(
      "<p>&lt;img src=x onerror=\"alert(1)\"&gt; &amp; co</p>",
    );
  });

  it("never makes links, so no address can be unsafe", () => {
    expect(markdownToHtml("[site](https://example.com)")).toBe("<p>site (https://example.com)</p>");
    expect(markdownToHtml("[x](javascript:alert(1))")).not.toMatch(/<a|href/);
    expect(markdownToHtml("<javascript:alert(1)>")).not.toMatch(/<a|href/);
    expect(markdownToHtml("[bad](https://example.com/%E0%A4%A)")).toContain("bad");
  });

  it.each([
    "Plain text",
    "One\n\nTwo",
    "# Title\n\n## Sub",
    "**b** *i* ~~s~~ `x()`",
    "a **bold** b",
    "`` a `b` c ``",
    "- One\n- Two\n  1. Nested\n  2. Again",
    "3. Third",
    "```ts\nconst a = 1 * 2;\nif (a) {}\n```",
    "> Quoted\n>\n> More",
    "Above\n\n---\n\nBelow",
    "Line one\\\nLine two",
    "2 \\* 3 and \\`tick\\` and a\\\\b",
    "\\# not a heading\n\n\\- not a list\n\n1\\. not a list",
    "snake_case and \\_lead",
    "Tom & Jerry <3 ok",
    "- **Bold** item with `code`\n- plain item",
  ])("reads back the Markdown it was given: %j", (markdown) => {
    expect(htmlToMarkdown(markdownToHtml(markdown))).toBe(markdown);
  });

  it("converts paragraphs, headings and inline formatting", () => {
    expect(markdownToHtml("# Title\n\nSome **bold**, *italic*, ~~gone~~ and `code`.")).toBe(
      "<h1>Title</h1><p>Some <strong>bold</strong>, <em>italic</em>, <s>gone</s> and <code>code</code>.</p>",
    );
  });

  it("converts lists, nested lists and numbered lists that start later", () => {
    expect(markdownToHtml("- One\n- Two\n  1. Nested")).toBe(
      "<ul><li><p>One</p></li><li><p>Two</p><ol><li><p>Nested</p></li></ol></li></ul>",
    );
    expect(markdownToHtml("3. Third")).toBe('<ol start="3"><li><p>Third</p></li></ol>');
  });

  it("converts code blocks with their language, blockquotes, rules and line breaks", () => {
    expect(markdownToHtml("```ts\nconst a = 1 * 2;\n```")).toBe(
      '<pre><code class="language-ts">const a = 1 * 2;</code></pre>',
    );
    expect(markdownToHtml("> Quoted\n\n---\n\nLine one\\\nLine two")).toBe(
      "<blockquote><p>Quoted</p></blockquote><hr><p>Line one<br>Line two</p>",
    );
  });

  it("keeps HTML in the Markdown as text", () => {
    expect(markdownToHtml("<script>alert(1)</script> & <b>x</b>")).toBe(
      "<p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;b&gt;x&lt;/b&gt;</p>",
    );
  });

  it("keeps a link's address as text, since the editor has no links", () => {
    expect(markdownToHtml("See [the docs](https://example.com/a) or <https://example.com>")).toBe(
      "<p>See the docs (https://example.com/a) or https://example.com</p>",
    );
  });

  it("writes tables and images, which the editor lacks, as text", () => {
    expect(markdownToHtml("| a |\n| - |\n| b |")).toBe("<p>| a |<br>| - |<br>| b |</p>");
    expect(markdownToHtml("![logo](https://example.com/logo.png)")).toBe("<p>logo (https://example.com/logo.png)</p>");
  });

  // Descriptions the editor can write survive a trip to Markdown and back
  it.each([
    "<p>One</p><p>Two</p>",
    "<h1>Title</h1><h3>Small</h3>",
    "<p><strong>b</strong> <em>i</em> <s>s</s> <code>x()</code></p>",
    "<p><code>a `b` c</code></p>",
    "<ul><li><p>One</p></li><li><p>Two</p><ol><li><p>Nested</p></li><li><p>Again</p></li></ol></li></ul>",
    '<ol start="3"><li><p>Third</p></li></ol>',
    '<pre><code class="language-ts">const a = 1 * 2;\nif (a) {}</code></pre>',
    "<pre><code>```</code></pre>",
    "<blockquote><p>Quoted</p><p>More</p></blockquote><hr><p>Line one<br>Line two</p>",
    "<p>2 * 3 and `tick` and a\\b, snake_case and _lead</p>",
    "<p># not a heading</p><p>- not a list</p><p>1. not a list</p>",
    "<p>Tom &amp; Jerry &lt;3</p>",
  ])("round-trips %s", (html) => {
    expect(markdownToHtml(htmlToMarkdown(html))).toBe(html);
  });
});
