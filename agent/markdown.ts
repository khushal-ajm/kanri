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

// Card descriptions are stored as HTML from the description editor (TipTap
// StarterKit plus text alignment) and shown to agents as Markdown. This covers
// the editor's formatting: paragraphs, headings, bold, italic, strikethrough,
// inline code, code blocks, bullet and numbered lists, blockquotes, horizontal
// rules and line breaks. Alignment has no Markdown form and is dropped.
// Markdown to HTML, for writing descriptions, belongs here too.

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html").body;

/** The plain text of a description, for searching. */
export const htmlToText = (html: string): string => (html ? (parse(html).textContent ?? "") : "");

const blockTags = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "PRE", "BLOCKQUOTE", "HR", "DIV", "LI"]);
const isBlock = (node: Node) => node instanceof Element && blockTags.has(node.tagName);

/** Escapes characters that Markdown would read as formatting anywhere in a line. */
const escapeText = (text: string) =>
  text
    .replace(/[\\*`~[]/g, "\\$&")
    .replace(/<(?=[A-Za-z/!?])/g, "\\<")
    // An underscore inside a word is never emphasis, so it stays readable
    .replace(/(^|[^\p{L}\p{N}])_|_(?=$|[^\p{L}\p{N}_])/gu, (match) => match.replace("_", "\\_"));

/** Escapes a line's start where it would read as a heading, quote, list or rule. */
const escapeLineStart = (line: string) =>
  line
    .replace(/^(#{1,6})(?=\s|$)/, "\\$1")
    .replace(/^([>+-])/, "\\$1")
    .replace(/^(\d+)([.)])(?=\s|$)/, "$1\\$2")
    .replace(/^(=+\s*)$/, "\\$1");

/** Joins inline pieces, keeping one space where two pieces meet on whitespace. */
const joinInline = (pieces: string[]) =>
  pieces.reduce((out, piece) => (out.endsWith(" ") && piece.startsWith(" ") ? out + piece.slice(1) : out + piece), "");

/** Wraps content in a marker, keeping its edge whitespace outside so the marker still counts. */
const wrap = (content: string, marker: string, closing = marker) => {
  const [, lead, inner, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(content)!;
  return inner ? `${lead}${marker}${inner}${closing}${trail}` : content;
};

const longestRun = (text: string, char: string) =>
  Math.max(0, ...(text.match(new RegExp(`${char}+`, "g")) ?? []).map((run) => run.length));

const inlineCode = (text: string) => {
  const code = text.replace(/\n/g, " ");
  const fence = "`".repeat(longestRun(code, "`") + 1);
  return code.includes("`") ? `${fence} ${code} ${fence}` : `${fence}${code}${fence}`;
};

const renderInline = (node: Node): string => {
  if (node.nodeType === Node.TEXT_NODE) return escapeText((node.textContent ?? "").replace(/\s+/g, " "));
  if (!(node instanceof Element)) return "";
  const children = () => joinInline([...node.childNodes].map(renderInline));
  switch (node.tagName) {
    case "BR":
      return "\\\n";
    case "STRONG":
    case "B":
      return wrap(children(), "**");
    case "EM":
    case "I":
      return wrap(children(), "*");
    case "S":
    case "STRIKE":
    case "DEL":
      return wrap(children(), "~~");
    case "CODE":
      return node.textContent ? inlineCode(node.textContent) : "";
    case "A": {
      const href = node.getAttribute("href");
      return href ? wrap(children(), "[", `](${href.replace(/[()\s]/g, encodeURIComponent)})`) : children();
    }
    default:
      return children();
  }
};

/** Finishes a run of inline content as one paragraph's text. */
const paragraph = (pieces: string[]) =>
  joinInline(pieces)
    .split("\n")
    .map((line) => escapeLineStart(line.trim()))
    .join("\n")
    .trim();

const indent = (text: string, by: string, first: string) =>
  text
    .split("\n")
    .map((line, i) => (i === 0 ? first + line : line ? by + line : line))
    .join("\n");

const renderList = (list: Element) => {
  const ordered = list.tagName === "OL";
  let number = Number(list.getAttribute("start") ?? 1) || 1;
  return [...list.children]
    .filter((item) => item.tagName === "LI")
    .map((item) => {
      const marker = ordered ? `${number++}. ` : "- ";
      // A nested list follows its item's text directly, keeping the list tight
      const body = renderBlockList(item).reduce(
        (out, block, i, all) => (i === 0 ? block : out + (all[i]!.match(/^(\s*)(- |\d+\. )/) ? "\n" : "\n\n") + block),
        "",
      );
      return indent(body, " ".repeat(marker.length), marker);
    })
    .join("\n");
};

const renderCodeBlock = (pre: Element) => {
  const text = (pre.textContent ?? "").replace(/\n$/, "");
  const language = /language-(\S+)/.exec(pre.querySelector("code")?.className ?? "")?.[1] ?? "";
  const fence = "`".repeat(Math.max(3, longestRun(text, "`") + 1));
  return `${fence}${language}\n${text}\n${fence}`;
};

const renderBlock = (element: Element): string => {
  switch (element.tagName) {
    case "UL":
    case "OL":
      return renderList(element);
    case "PRE":
      return renderCodeBlock(element);
    case "HR":
      return "---";
    case "BLOCKQUOTE":
      return renderBlocks(element)
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n");
    case "P":
      return paragraph([...element.childNodes].map(renderInline));
    default: {
      const heading = /^H([1-6])$/.exec(element.tagName);
      if (heading) {
        const text = joinInline([...element.childNodes].map(renderInline)).replace(/\\\n/g, " ").trim();
        return text && `${"#".repeat(Number(heading[1]))} ${text}`;
      }
      return renderBlocks(element);
    }
  }
};

/** Renders a container's children as Markdown blocks, gathering loose inline content into paragraphs. */
const renderBlockList = (container: Element): string[] => {
  const blocks: string[] = [];
  let inline: string[] = [];
  const flush = () => {
    blocks.push(paragraph(inline));
    inline = [];
  };
  for (const child of container.childNodes) {
    if (isBlock(child)) {
      flush();
      blocks.push(renderBlock(child as Element));
    } else {
      inline.push(renderInline(child));
    }
  }
  flush();
  return blocks.filter((block) => block !== "");
};

const renderBlocks = (container: Element) => renderBlockList(container).join("\n\n");

/** A description as Markdown. */
export const htmlToMarkdown = (html: string): string => (html ? renderBlocks(parse(html)) : "");
