(function (root) {
  "use strict";

  function readLongBracket(source, start) {
    if (source.charAt(start) !== "[") return null;
    let cursor = start + 1;
    while (source.charAt(cursor) === "=") cursor++;
    if (source.charAt(cursor) !== "[") return null;
    const equals = cursor - start - 1;
    const close = "]" + "=".repeat(equals) + "]";
    const end = source.indexOf(close, cursor + 1);
    if (end < 0) throw new Error("Unterminated Lua long bracket at character " + start);
    return { end: end + close.length, raw: source.slice(start, end + close.length) };
  }

  function decodeQuoted(raw) {
    const body = raw.slice(1, -1);
    let out = "";
    for (let i = 0; i < body.length; i++) {
      const ch = body.charAt(i);
      if (ch !== "\\") { out += ch; continue; }
      const next = body.charAt(++i);
      if (next === undefined) break;
      const simple = { a: "\x07", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\x0b", "\\": "\\", '"': '"', "'": "'" };
      if (Object.prototype.hasOwnProperty.call(simple, next)) out += simple[next];
      else if (next === "\n") out += "\n";
      else if (next === "\r") {
        if (body.charAt(i + 1) === "\n") i++;
        out += "\n";
      } else if (next === "z") {
        while (i + 1 < body.length && /\s/.test(body.charAt(i + 1))) i++;
      } else if (next === "x") {
        const hex = body.slice(i + 1, i + 3);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) { out += String.fromCharCode(parseInt(hex, 16)); i += 2; }
        else out += "x";
      } else if (next === "u" && body.charAt(i + 1) === "{") {
        const close = body.indexOf("}", i + 2);
        const hex = close < 0 ? "" : body.slice(i + 2, close);
        const point = /^[0-9a-fA-F]+$/.test(hex) ? parseInt(hex, 16) : -1;
        if (point >= 0 && point <= 0x10ffff) { out += String.fromCodePoint(point); i = close; }
        else out += "u";
      } else if (/[0-9]/.test(next)) {
        let digits = next;
        while (digits.length < 3 && /[0-9]/.test(body.charAt(i + 1))) digits += body.charAt(++i);
        const value = parseInt(digits, 10);
        out += String.fromCharCode(value <= 255 ? value : value % 256);
      } else out += next;
    }
    return out;
  }

  function quoteLua(value) {
    let out = '"';
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i), ch = value.charAt(i);
      if (ch === "\\") out += "\\\\";
      else if (ch === '"') out += '\\"';
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "\\r";
      else if (ch === "\t") out += "\\t";
      else if (code < 32 || code === 127) out += "\\" + String(code).padStart(3, "0");
      else out += ch;
    }
    return out + '"';
  }

  function tokenize(source) {
    const tokens = [];
    let i = 0, line = 1;
    const add = (type, raw, value, startLine) => tokens.push({ type, raw, value: value == null ? raw : value, line: startLine == null ? line : startLine });
    const operators = ["...", "..=", "::", "==", "~=", "<=", ">=", "<<", ">>", "//", "+=", "-=", "*=", "/=", "%=", "^=", "->", ".."];
    const singles = new Set("+-*/%^#<>=(){}[];:,.&|~?!");
    while (i < source.length) {
      const ch = source.charAt(i);
      if (/\s/.test(ch)) {
        if (ch === "\n") line++;
        else if (ch === "\r" && source.charAt(i + 1) === "\n") { line++; i++; }
        i++;
        continue;
      }
      const start = i, startLine = line;
      if (ch === "-" && source.charAt(i + 1) === "-") {
        i += 2;
        const long = readLongBracket(source, i);
        if (long) {
          line += (long.raw.match(/\n/g) || []).length;
          i = long.end;
          add("comment", source.slice(start, i), null, startLine);
        } else {
          while (i < source.length && source.charAt(i) !== "\n") i++;
          add("comment", source.slice(start, i), null, startLine);
        }
        continue;
      }
      if (ch === "'" || ch === '"') {
        const quote = ch;
        i++;
        let closed = false;
        while (i < source.length) {
          const current = source.charAt(i++);
          if (current === "\\") {
            if (i < source.length) {
              if (source.charAt(i) === "\r" && source.charAt(i + 1) === "\n") { i += 2; line++; }
              else { if (source.charAt(i) === "\n") line++; i++; }
            }
          } else if (current === quote) { closed = true; break; }
          else if (current === "\n") line++;
        }
        if (!closed) throw new Error("Unterminated quoted string at line " + startLine);
        const raw = source.slice(start, i);
        add("string", raw, decodeQuoted(raw), startLine);
        continue;
      }
      if (source.charCodeAt(i) === 96) {
        i++;
        let closed = false;
        while (i < source.length) {
          const current = source.charAt(i++);
          if (current === "\\") i++;
          else if (source.charCodeAt(i - 1) === 96) { closed = true; break; }
          else if (current === "\n") line++;
        }
        if (!closed) throw new Error("Unterminated interpolated string at line " + startLine);
        add("template", source.slice(start, i), null, startLine);
        continue;
      }
      if (ch === "[") {
        const long = readLongBracket(source, i);
        if (long) {
          line += (long.raw.match(/\n/g) || []).length;
          i = long.end;
          add("longstring", long.raw, null, startLine);
          continue;
        }
      }
      if (/[A-Za-z_]/.test(ch)) {
        i++;
        while (i < source.length && /[A-Za-z0-9_]/.test(source.charAt(i))) i++;
        add("word", source.slice(start, i), null, startLine);
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(source.charAt(i + 1)))) {
        i++;
        if (ch === "0" && /[xX]/.test(source.charAt(i))) {
          i++;
          while (i < source.length && /[0-9a-fA-F.]/.test(source.charAt(i))) i++;
          if (/[pP]/.test(source.charAt(i))) {
            i++;
            if (/[+-]/.test(source.charAt(i))) i++;
            while (/[0-9]/.test(source.charAt(i))) i++;
          }
        } else {
          while (i < source.length && /[0-9.eE]/.test(source.charAt(i))) i++;
          if (/[+-]/.test(source.charAt(i)) && /[eE]/.test(source.charAt(i - 1))) {
            i++;
            while (/[0-9]/.test(source.charAt(i))) i++;
          }
        }
        add("number", source.slice(start, i), null, startLine);
        continue;
      }
      let operator = "";
      for (const candidate of operators) {
        if (source.startsWith(candidate, i)) { operator = candidate; break; }
      }
      if (operator) { i += operator.length; add("operator", operator, null, startLine); continue; }
      if (singles.has(ch)) { i++; add("operator", ch, null, startLine); continue; }
      throw new Error("Unsupported character " + JSON.stringify(ch) + " at line " + line);
    }
    return tokens;
  }

  function foldStringChar(tokens, stats) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const a = tokens[i], b = tokens[i + 1], c = tokens[i + 2], d = tokens[i + 3];
      if (a && a.type === "word" && a.value === "string" && b && b.value === "." &&
          c && c.type === "word" && c.value === "char" && d && d.value === "(") {
        let cursor = i + 4;
        const bytes = [];
        let expectNumber = true, valid = true;
        while (cursor < tokens.length && tokens[cursor].value !== ")") {
          const token = tokens[cursor];
          if (expectNumber && token.type === "number") {
            const n = Number(token.raw);
            if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > 255) { valid = false; break; }
            bytes.push(n); expectNumber = false;
          } else if (!expectNumber && token.value === ",") expectNumber = true;
          else { valid = false; break; }
          cursor++;
        }
        if (valid && cursor < tokens.length && tokens[cursor].value === ")" && (!expectNumber || bytes.length === 0)) {
          const value = String.fromCharCode.apply(null, bytes);
          out.push({ type: "string", raw: quoteLua(value), value, line: a.line });
          stats.stringCharCalls++;
          i = cursor;
          continue;
        }
      }
      out.push(a);
    }
    return out;
  }

  function foldLiteralConcats(tokens, stats) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type !== "string") { out.push(token); continue; }
      let value = token.value, cursor = i;
      while (tokens[cursor + 1] && tokens[cursor + 1].value === ".." &&
             tokens[cursor + 2] && tokens[cursor + 2].type === "string") {
        value += tokens[cursor + 2].value;
        cursor += 2;
        stats.literalConcats++;
      }
      out.push({ type: "string", raw: quoteLua(value), value, line: token.line });
      i = cursor;
    }
    return out;
  }

  const STATEMENT_STARTS = new Set(["local", "return", "if", "for", "while", "repeat", "function", "break", "continue", "goto", "type", "export"]);
  const BINARY = new Set(["=", "+", "-", "*", "/", "//", "%", "^", "==", "~=", "<", ">", "<=", ">=", "..", "..=", "+=", "-=", "*=", "/=", "%=", "^=", "and", "or", "in", "&", "|", "~", "<<", ">>"]);
  const NO_SPACE_BEFORE = new Set([")", "]", "}", ",", ";", ".", ":", "::"]);
  const NO_SPACE_AFTER = new Set(["(", "[", ".", ":", "::"]);

  function beautify(tokens) {
    let output = "", line = "", indent = 0, previous = null;
    let functionPending = false, functionParens = 0;
    const flush = () => {
      if (line.trim()) output += "  ".repeat(Math.max(0, indent)) + line.trimEnd() + "\n";
      line = "";
    };
    const add = (value, space) => {
      if (space && line && !/\s$/.test(line)) line += " ";
      line += value;
    };
    const isAtom = token => token && ["word", "number", "string", "longstring", "template"].includes(token.type);
    const needsSpace = (prev, current) => {
      if (!prev || !line) return false;
      const p = prev.value, c = current.value;
      if (NO_SPACE_BEFORE.has(c) || NO_SPACE_AFTER.has(p)) return false;
      if (c === "(") return prev.type === "word" && !["if", "while", "for", "function", "return"].includes(p) ? false : p === "function" ? false : true;
      if (c === "[") return false;
      if (p === "{") return false;
      if (BINARY.has(p) || BINARY.has(c)) return true;
      if (c === "{" || p === ",") return true;
      if (isAtom(prev) && isAtom(current)) return true;
      if ((prev.type === "word" || current.type === "word") && c !== "." && p !== ".") return true;
      return false;
    };

    for (const token of tokens) {
      const value = token.value;
      if (token.type === "comment") {
        if (line && !/\s$/.test(line)) line += " ";
        line += token.raw;
        flush();
        previous = token;
        continue;
      }

      if (token.type === "word" && ["end", "until", "else", "elseif"].includes(value)) {
        flush();
        indent = Math.max(0, indent - 1);
      } else if (token.type === "word" && STATEMENT_STARTS.has(value) && line.trim() && previous &&
          !BINARY.has(previous.value) &&
          ![",", "(", "[", ".", ":", "return", "then", "do"].includes(previous.value)) {
        flush();
      }

      if (previous && token.line > previous.line && line.trim() &&
          !BINARY.has(previous.value) &&
          ![",", "(", "[", ".", ":", "then", "do"].includes(previous.value)) flush();

      const space = needsSpace(previous, token);
      add(token.type === "string" ? quoteLua(token.value) : token.raw, space);

      if (functionPending) {
        if (value === "(") functionParens++;
        else if (value === ")" && functionParens > 0) {
          functionParens--;
          if (functionParens === 0) { flush(); indent++; functionPending = false; }
        }
      }
      if (token.type === "word" && value === "function") { functionPending = true; functionParens = 0; }

      if (token.type === "word" && (value === "then" || value === "do" || value === "repeat")) {
        flush();
        indent++;
      } else if (token.type === "word" && value === "else") {
        flush();
        indent++;
      } else if ((token.type === "word" && value === "end") || (token.type === "operator" && value === ";")) {
        flush();
      } else if (token.type === "operator" && value === ",") {
        if (line && !/\s$/.test(line)) line += " ";
      }
      previous = token;
    }
    flush();
    return output.trimEnd();
  }

  function deobfuscate(source) {
    if (typeof source !== "string" || !source.trim()) throw new Error("Paste Lua source before deobfuscating.");
    if (source.length > 2 * 1024 * 1024) throw new Error("Input is larger than the 2 MB browser limit.");
    const stats = { decodedStrings: 0, stringCharCalls: 0, literalConcats: 0, tokens: 0 };
    let tokens = tokenize(source);
    stats.tokens = tokens.length;
    for (const token of tokens) {
      if (token.type === "string" && token.raw.indexOf("\\") !== -1) stats.decodedStrings++;
    }
    tokens = foldStringChar(tokens, stats);
    tokens = foldLiteralConcats(tokens, stats);
    const code = beautify(tokens);
    const notes = [
      "Static analysis only; the input was not executed.",
      "This pass decodes ordinary Lua string escapes, folds constant string.char() calls and literal concatenations, then formats the source.",
      "Obfuscated local names, dynamically generated code, encrypted payloads, and VM-based control flow cannot be reliably reconstructed by this lightweight pass."
    ];
    if (/Crustfuscate Serial|morphEval|OPCODE_TOKEN_ALPHABET/.test(source)) {
      notes.push("Crustfuscate-style VM output may require a matching VM devirtualizer; this tool does not claim to recover original source from VM bytecode.");
    }
    return { code, stats, notes };
  }

  root.CrustfuscateDeobfuscator = { deobfuscate, version: "1.0.0" };
})(typeof window !== "undefined" ? window : globalThis);
