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

// Markdown to HTML. A small CommonMark subset: the formatting above, plus
// links to web and mail addresses. Raw HTML in the Markdown is kept as text.

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttribute = (text: string) => escapeHtml(text).replace(/"/g, "&quot;");

const isPunctuation = (char: string | undefined) => !!char && /[!-/:-@[-`{-~]/.test(char);
const isWordChar = (char: string | undefined) => !!char && /[\p{L}\p{N}]/u.test(char);
const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);

/** Where the code span or delimiter run starting at `from` closes, skipping escapes and code spans; -1 if it doesn't. */
const findClosing = (text: string, from: number, delimiter: string): number => {
  for (let i = from; i < text.length; i++) {
    const char = text[i]!;
    if (char === "\\") {
      i++;
      continue;
    }
    if (char === "`") {
      const run = /^`+/.exec(text.slice(i))![0];
      const end = text.indexOf(run, i + run.length);
      if (end !== -1) i = end + run.length - 1;
      continue;
    }
    if (!text.startsWith(delimiter, i)) continue;
    // A single * or _ skips over doubled ones, which belong to strong emphasis
    if (delimiter.length === 1 && text[i + 1] === delimiter) {
      i++;
      continue;
    }
    if (isSpace(text[i - 1])) continue;
    if (delimiter[0] === "_" && isWordChar(text[i + delimiter.length])) continue;
    return i;
  }
  return -1;
};

const safeDecode = (uri: string) => {
  try {
    return decodeURIComponent(uri);
  } catch {
    return uri;
  }
};

const safeHref = (href: string) => /^(https?:|mailto:)/i.test(href);

const renderMarkdownInline = (text: string): string => {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const char = text[i]!;
    const rest = text.slice(i);

    if (char === "\\" && isPunctuation(text[i + 1])) {
      out += escapeHtml(text[i + 1]!);
      i += 2;
      continue;
    }
    if (char === "\n") {
      out += "<br>";
      i++;
      continue;
    }
    if (char === "`") {
      const run = /^`+/.exec(rest)![0];
      const end = text.indexOf(run, i + run.length);
      // The closing run must be exactly as long as the opening one
      if (end !== -1 && text[end + run.length] !== "`") {
        let code = text.slice(i + run.length, end);
        if (/^ .*[^ ].* $/s.test(code)) code = code.slice(1, -1);
        out += `<code>${escapeHtml(code)}</code>`;
        i = end + run.length;
        continue;
      }
      out += run;
      i += run.length;
      continue;
    }
    if (char === "[") {
      const link = /^\[((?:\\.|[^\]\\])*)\]\(([^()\s]*)\)/.exec(rest);
      if (link) {
        const inner = renderMarkdownInline(link[1]!);
        const href = safeDecode(link[2]!);
        out += safeHref(href) ? `<a href="${escapeAttribute(href)}">${inner}</a>` : inner;
        i += link[0].length;
        continue;
      }
    }
    const delimiter = ["**", "__", "~~", "*", "_"].find((d) => rest.startsWith(d));
    if (delimiter) {
      const opens = !isSpace(text[i + delimiter.length]) && !(delimiter[0] === "_" && isWordChar(text[i - 1]));
      const close = opens ? findClosing(text, i + delimiter.length + 1, delimiter) : -1;
      if (close !== -1) {
        const tag = delimiter === "~~" ? "s" : delimiter.length === 2 ? "strong" : "em";
        out += `<${tag}>${renderMarkdownInline(text.slice(i + delimiter.length, close))}</${tag}>`;
        i = close + delimiter.length;
        continue;
      }
      out += escapeHtml(delimiter);
      i += delimiter.length;
      continue;
    }
    out += escapeHtml(char);
    i++;
  }
  return out;
};

/** A paragraph's lines as inline HTML: soft line breaks become spaces, hard ones (a trailing \ or two spaces) <br>. */
const paragraphInline = (lines: string[]) =>
  renderMarkdownInline(
    lines
      .map((line) => line.trim())
      .reduce((text, line, i, all) => {
        if (i === all.length - 1) return text + line;
        const backslashes = /\\*$/.exec(line)![0].length;
        if (backslashes % 2 === 1) return text + line.slice(0, -1) + "\n";
        if (/ {2,}$/.test(lines[i]!)) return text + line + "\n";
        return text + line + " ";
      }, ""),
  );

const fenceStart = /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
const headingLine = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const ruleLine = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const quoteLine = /^ {0,3}>/;
const listItemLine = /^( {0,3})([-*+]|(\d{1,9})[.)])(?:( +)(.*))?$/;

const isBlockStart = (line: string) =>
  fenceStart.test(line) || headingLine.test(line) || ruleLine.test(line) || quoteLine.test(line) || listItemLine.test(line);

const indentOf = (line: string) => /^ */.exec(line)![0].length;
const isBlank = (line: string) => line.trim() === "";

const renderMarkdownBlocks = (lines: string[]): string => {
  let html = "";
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (isBlank(line)) {
      i++;
      continue;
    }

    const fence = fenceStart.exec(line);
    if (fence) {
      const [, marker, language] = fence;
      const closing = new RegExp(`^ {0,3}${marker![0] === "`" ? "`" : "~"}{${marker!.length},}\\s*$`);
      const code: string[] = [];
      for (i++; i < lines.length && !closing.test(lines[i]!); i++) code.push(lines[i]!);
      i++;
      const attribute = language ? ` class="language-${escapeAttribute(language)}"` : "";
      html += `<pre><code${attribute}>${escapeHtml(code.join("\n"))}</code></pre>`;
      continue;
    }

    if (ruleLine.test(line)) {
      html += "<hr>";
      i++;
      continue;
    }

    const heading = headingLine.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      html += `<h${level}>${renderMarkdownInline(heading[2] ?? "")}</h${level}>`;
      i++;
      continue;
    }

    if (quoteLine.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && quoteLine.test(lines[i]!); i++) quoted.push(lines[i]!.replace(/^ {0,3}> ?/, ""));
      html += `<blockquote>${renderMarkdownBlocks(quoted)}</blockquote>`;
      continue;
    }

    const item = listItemLine.exec(line);
    if (item) {
      const ordered = item[3] !== undefined;
      const start = ordered ? Number(item[3]) : 1;
      const items: string[] = [];
      while (i < lines.length) {
        const current = listItemLine.exec(lines[i]!);
        if (!current || (current[3] !== undefined) !== ordered || ruleLine.test(lines[i]!)) break;
        const contentIndent = current[1]!.length + current[2]!.length + Math.min((current[4] ?? " ").length, 4);
        const body = [current[5] ?? ""];
        for (i++; i < lines.length; i++) {
          const next = lines[i]!;
          if (isBlank(next)) {
            // A blank line stays in the item only if indented content follows
            const following = lines.slice(i).find((l) => !isBlank(l));
            if (following === undefined || indentOf(following) < contentIndent) break;
            body.push("");
          } else if (indentOf(next) >= contentIndent) {
            body.push(next.slice(contentIndent));
          } else if (!isBlank(body.at(-1)!) && !isBlockStart(next)) {
            body.push(next.trim()); // a lazy continuation of the item's paragraph
          } else {
            break;
          }
        }
        items.push(`<li>${renderMarkdownBlocks(body)}</li>`);
        // Blank lines between items keep the list going
        while (i < lines.length && isBlank(lines[i]!) && lines.slice(i).find((l) => !isBlank(l))?.match(listItemLine)) i++;
      }
      const tag = ordered ? "ol" : "ul";
      html += `<${tag}${ordered && start !== 1 ? ` start="${start}"` : ""}>${items.join("")}</${tag}>`;
      continue;
    }

    const paragraph: string[] = [];
    for (; i < lines.length && !isBlank(lines[i]!) && (paragraph.length === 0 || !isBlockStart(lines[i]!)); i++) {
      paragraph.push(lines[i]!);
    }
    html += `<p>${paragraphInline(paragraph)}</p>`;
  }
  return html;
};

/** Markdown as the HTML the description editor stores. */
export const markdownToHtml = (markdown: string): string =>
  renderMarkdownBlocks(markdown.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"));
