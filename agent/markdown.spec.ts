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

// Markdown an agent writes, as the HTML the description editor would store
describe("markdownToHtml", () => {
  it("returns an empty description for empty Markdown", () => {
    expect(markdownToHtml("")).toBe("");
    expect(markdownToHtml("  \n\n ")).toBe("");
  });

  it("makes paragraphs, joining soft-wrapped lines", () => {
    expect(markdownToHtml("One\n\nTwo")).toBe("<p>One</p><p>Two</p>");
    expect(markdownToHtml("one\nline")).toBe("<p>one line</p>");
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
    expect(markdownToHtml("* star\n+ plus")).toBe("<ul><li><p>star</p></li><li><p>plus</p></li></ul>");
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

  it("makes links, but only to safe addresses", () => {
    expect(markdownToHtml("[site](https://example.com)")).toBe('<p><a href="https://example.com">site</a></p>');
    expect(markdownToHtml("[x](javascript:alert(1))")).not.toContain("href");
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
    "[site](https://example.com)",
    "- **Bold** item with `code`\n- [link](https://example.com)",
  ])("reads back the Markdown it was given: %j", (markdown) => {
    expect(htmlToMarkdown(markdownToHtml(markdown))).toBe(markdown);
  });
});
