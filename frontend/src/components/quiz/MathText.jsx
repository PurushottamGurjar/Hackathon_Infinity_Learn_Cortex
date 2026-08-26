import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const DELIM_RE =
  /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;

/** Common TeX commands that signal bare (undelimited) math. */
const BARE_TEX_RE =
  /\\(frac|dfrac|tfrac|sqrt|sin|cos|tan|cot|sec|csc|log|ln|exp|lim|sum|int|prod|infty|partial|nabla|cdot|times|div|pm|mp|leq|geq|neq|approx|equiv|sim|propto|rightarrow|leftarrow|Rightarrow|Leftarrow|to|in|notin|subset|supset|cup|cap|emptyset|forall|exists|text|textrm|textit|textbf|mathbb|mathrm|mathbf|mathcal|operatorname|left|right|big|Big|overline|underline|vec|hat|bar|dot|ddot|tilde|alpha|beta|gamma|delta|epsilon|theta|phi|psi|omega|sigma|lambda|mu|nu|pi|rho|tau|xi|eta|zeta|chi|Gamma|Delta|Theta|Phi|Psi|Omega|Sigma|Lambda|Pi)/;

function unescapeLatex(raw) {
  // JSON / Gemini sometimes double-escapes: \\frac → \frac
  return String(raw).replace(/\\\\([a-zA-Z])/g, '\\$1');
}

/**
 * Short MCQ answers like `8 \text{ m/s}^2` or `\frac{8}{\pi}` — wrap whole string.
 * Long English sentences fall through to fragment wrapping.
 */
function isOptionStyleMath(text) {
  if (!/\\[a-zA-Z]+/.test(text)) return false;
  const longWords = (text.match(/\b[A-Za-z]{4,}\b/g) || []).filter(
    (w) =>
      !/^(frac|dfrac|tfrac|sqrt|text|textrm|textit|textbf|mathrm|mathbf|mathbb|mathcal|left|right|cdot|times|infty|partial|sin|cos|tan|log|lim|sum|int)$/i.test(
        w,
      ),
  );
  // Options are short; questions have many real words
  return longWords.length === 0 && text.length < 160;
}

/**
 * Wrap bare TeX option strings like \frac{2n-1}{n^2} or 8 \text{ m/s}^2.
 * Mixed prose is handled by wrapBareFragments.
 */
function normalizeMathSource(raw) {
  let text = unescapeLatex(raw).trim();
  if (!text) return text;
  if (/\$|\\\(|\\\[/.test(text)) return text;

  if (isOptionStyleMath(text) || (text.startsWith('\\') && BARE_TEX_RE.test(text))) {
    return `$${text}$`;
  }

  return text;
}

/**
 * Wrap bare TeX fragments inside mixed prose when no $ delimiters exist.
 */
function wrapBareFragments(text) {
  if (/\$|\\\(|\\\[/.test(text) || !BARE_TEX_RE.test(text)) return text;

  let out = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\\' && /[a-zA-Z]/.test(text[i + 1] || '')) {
      const start = i;
      // Consume one or more chained TeX commands + args
      while (i < text.length && text[i] === '\\' && /[a-zA-Z]/.test(text[i + 1] || '')) {
        i += 1;
        while (i < text.length && /[a-zA-Z]/.test(text[i])) i += 1;

        while (i < text.length) {
          const ch = text[i];
          if (ch === '{' || ch === '[') {
            const open = ch;
            const close = ch === '{' ? '}' : ']';
            let depth = 1;
            i += 1;
            while (i < text.length && depth > 0) {
              if (text[i] === open) depth += 1;
              else if (text[i] === close) depth -= 1;
              i += 1;
            }
            continue;
          }
          if (ch === '^' || ch === '_') {
            i += 1;
            if (text[i] === '{') continue;
            if (text[i] === '\\') continue; // next loop iteration of outer while
            if (/[a-zA-Z0-9]/.test(text[i] || '')) {
              i += 1;
            }
            continue;
          }
          if (/[0-9+\-*/=.,()|]/.test(ch)) {
            i += 1;
            continue;
          }
          break;
        }
      }

      const chunk = text.slice(start, i).trim();
      out += chunk ? `$${chunk}$` : text.slice(start, i);
    } else {
      out += text[i];
      i += 1;
    }
  }
  return out;
}

function splitMathParts(raw) {
  const normalized = wrapBareFragments(normalizeMathSource(raw));
  const parts = [];
  let last = 0;
  let match;
  const re = new RegExp(DELIM_RE.source, 'g');

  while ((match = re.exec(normalized)) !== null) {
    if (match.index > last) {
      parts.push({ type: 'text', value: normalized.slice(last, match.index) });
    }
    const display = match[1] != null || match[2] != null;
    const latex = (match[1] || match[2] || match[3] || match[4] || '').trim();
    if (latex) parts.push({ type: 'math', value: latex, display });
    last = match.index + match[0].length;
  }

  if (last < normalized.length) {
    parts.push({ type: 'text', value: normalized.slice(last) });
  }

  if (!parts.length) {
    parts.push({ type: 'text', value: normalized });
  }

  return parts;
}

/**
 * Render mixed plain text + LaTeX ($...$ / $$...$$ / bare \frac{...}).
 */
export default function MathText({ text, className = '' }) {
  const nodes = useMemo(() => {
    const raw = text == null ? '' : String(text);
    if (!raw) return [{ type: 'text', value: '' }];
    return splitMathParts(raw);
  }, [text]);

  return (
    <span className={`math-text ${className}`.trim()}>
      {nodes.map((part, i) => {
        if (part.type === 'text') {
          return <span key={i}>{part.value}</span>;
        }
        try {
          const html = katex.renderToString(part.value, {
            throwOnError: false,
            displayMode: Boolean(part.display),
            strict: 'ignore',
            trust: false,
          });
          return (
            <span
              key={i}
              className={part.display ? 'math-text-block' : 'math-text-inline'}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return <span key={i}>{part.value}</span>;
        }
      })}
    </span>
  );
}
