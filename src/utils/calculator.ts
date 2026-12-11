export type AngleUnit = 'deg' | 'rad';

export interface EvaluateOptions {
  allowScientific?: boolean;
  angleUnit?: AngleUnit;
  variables?: Record<string, number>;
  allowImplicitMultiplication?: boolean;
  autoCloseParens?: boolean;
}

export type EvalResult =
  | { ok: true; value: number; formatted: string }
  | { ok: false; error: string };

const SCIENTIFIC_FUNCTIONS = new Set(['sin', 'cos', 'tan', 'log', 'ln', 'sqrt']);
const SCIENTIFIC_CONSTANTS = new Set(['pi', 'e']);

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'var'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '%' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function normalizeExpression(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/√/g, 'sqrt')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/,/g, '')
    .trim();
}

function tokenize(
  input: string,
  allowedVars?: Set<string>
): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') {
          dotCount += 1;
          if (dotCount > 1) {
            return { ok: false, error: 'Invalid number format' };
          }
        }
        i += 1;
      }
      const numStr = input.slice(start, i);
      if (numStr === '.') {
        return { ok: false, error: 'Invalid number format' };
      }
      const num = Number(numStr);
      if (!Number.isFinite(num)) {
        return { ok: false, error: 'Number out of range' };
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        i += 1;
      }
      const ident = input.slice(start, i);
      const lower = ident.toLowerCase();
      if (SCIENTIFIC_FUNCTIONS.has(lower) || SCIENTIFIC_CONSTANTS.has(lower)) {
        tokens.push({ type: 'ident', value: lower });
        continue;
      }
      if (allowedVars?.has(lower)) {
        tokens.push({ type: 'var', value: lower });
        continue;
      }
      return { ok: false, error: `Unknown variable "${ident}"` };
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }

    return { ok: false, error: `Unexpected character "${ch}"` };
  }

  return { ok: true, tokens };
}

function insertImplicitMultiplication(tokens: Token[]): Token[] {
  if (tokens.length < 2) return tokens;
  const out: Token[] = [];
  const endsValue = (t: Token): boolean =>
    t.type === 'number' ||
    t.type === 'var' ||
    t.type === 'rparen' ||
    (t.type === 'op' && t.value === '%') ||
    (t.type === 'ident' && SCIENTIFIC_CONSTANTS.has(t.value));
  const startsValue = (t: Token): boolean =>
    t.type === 'number' ||
    t.type === 'var' ||
    t.type === 'lparen' ||
    t.type === 'ident';

  for (let i = 0; i < tokens.length; i++) {
    const curr = tokens[i];
    if (i > 0 && endsValue(tokens[i - 1]) && startsValue(curr)) {
      out.push({ type: 'op', value: '*' });
    }
    out.push(curr);
  }
  return out;
}

export function expressionUsesVariableX(rawInput: string): boolean {
  const normalized = normalizeExpression(rawInput);
  if (!normalized) return false;
  return /(^|[^a-zA-Z_])x($|[^a-zA-Z0-9_])/i.test(normalized);
}

export function usesScientificFeatures(rawInput: string): boolean {
  const normalized = normalizeExpression(rawInput);
  if (!normalized) return false;
  const tokenized = tokenize(normalized);
  if (!tokenized.ok) {
    return /\^|\b(sin|cos|tan|log|ln|sqrt|pi|e)\b/i.test(normalized);
  }
  return tokenized.tokens.some(
    (token) =>
      token.type === 'ident' || (token.type === 'op' && token.value === '^')
  );
}

export function cleanPrecision(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (Object.is(value, -0) || Math.abs(value) < 1e-15) return 0;
  return Number(value.toPrecision(12));
}

export function formatNumber(value: number): string {
  const cleaned = cleanPrecision(value);
  if (!Number.isFinite(cleaned)) return 'Error';
  if (Math.abs(cleaned) >= 1e12 || (cleaned !== 0 && Math.abs(cleaned) < 1e-9)) {
    return cleaned.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return cleaned.toLocaleString('en-US', {
    maximumFractionDigits: 10,
  });
}

export function autoCloseParentheses(rawInput: string): string {
  const trimmed = rawInput.trimEnd();
  if (!trimmed) return rawInput;
  // Don't auto-close if expression still ends with an open paren or binary operator
  if (/[+\-*/^(]$/.test(trimmed)) {
    return rawInput;
  }
  let balance = 0;
  for (const ch of trimmed) {
    if (ch === '(') balance += 1;
    else if (ch === ')') balance = Math.max(0, balance - 1);
  }
  if (balance <= 0) return rawInput;
  return `${trimmed}${')'.repeat(balance)}`;
}

export function evaluateExpression(
  rawInput: string,
  options: EvaluateOptions = {}
): EvalResult {
  const allowScientific = options.allowScientific ?? true;
  const angleUnit: AngleUnit = options.angleUnit ?? 'deg';
  const variables = options.variables;
  const allowedVarKeys = variables
    ? new Set(Object.keys(variables).map((k) => k.toLowerCase()))
    : undefined;

  const preparedInput = options.autoCloseParens
    ? autoCloseParentheses(rawInput)
    : rawInput;
  const normalized = normalizeExpression(preparedInput);
  if (!normalized) {
    return { ok: true, value: 0, formatted: '0' };
  }

  const tokenized = tokenize(normalized, allowedVarKeys);
  if (!tokenized.ok) {
    return { ok: false, error: tokenized.error };
  }

  const tokens = options.allowImplicitMultiplication
    ? insertImplicitMultiplication(tokenized.tokens)
    : tokenized.tokens;
  if (tokens.length === 0) {
    return { ok: true, value: 0, formatted: '0' };
  }

  if (
    !allowScientific &&
    tokens.some(
      (token) =>
        token.type === 'ident' || (token.type === 'op' && token.value === '^')
    )
  ) {
    return {
      ok: false,
      error: 'Scientific functions require a Pro or Business plan.',
    };
  }

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    const t = tokens[pos];
    pos += 1;
    return t;
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '*' || t.value === '/')) {
        consume();
        const right = parseUnary();
        if (t.value === '/') {
          if (right === 0) {
            throw new Error('Division by zero');
          }
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): number {
    const t = peek();
    if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const val = parseUnary();
      return t.value === '-' ? -val : val;
    }
    return parsePower();
  }

  function parsePower(): number {
    const left = parsePostfix();
    const t = peek();
    if (t && t.type === 'op' && t.value === '^') {
      consume();
      const right = parseUnary();
      const powered = Math.pow(left, right);
      if (!Number.isFinite(powered)) {
        throw new Error('Result out of range');
      }
      return powered;
    }
    return left;
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (true) {
      const t = peek();
      if (t && t.type === 'op' && t.value === '%') {
        consume();
        val = val / 100;
      } else {
        break;
      }
    }
    return val;
  }

  function applyScientificFunction(name: string, arg: number): number {
    const toRadians = (v: number) =>
      angleUnit === 'deg' ? (v * Math.PI) / 180 : v;

    switch (name) {
      case 'sin':
        return Math.sin(toRadians(arg));
      case 'cos':
        return Math.cos(toRadians(arg));
      case 'tan': {
        const rad = toRadians(arg);
        if (Math.abs(Math.cos(rad)) < 1e-12) {
          throw new Error('Tangent is undefined at this angle');
        }
        return Math.tan(rad);
      }
      case 'log':
        if (arg <= 0) {
          throw new Error('Logarithm requires a positive number');
        }
        return Math.log10(arg);
      case 'ln':
        if (arg <= 0) {
          throw new Error('Natural log requires a positive number');
        }
        return Math.log(arg);
      case 'sqrt':
        if (arg < 0) {
          throw new Error('Square root requires a non-negative number');
        }
        return Math.sqrt(arg);
      default:
        throw new Error(`Unknown function "${name}"`);
    }
  }

  function parsePrimary(): number {
    const t = peek();
    if (!t) {
      throw new Error('Incomplete expression');
    }
    if (t.type === 'number') {
      consume();
      return t.value;
    }
    if (t.type === 'var') {
      consume();
      const val = variables?.[t.value];
      if (val === undefined || !Number.isFinite(val)) {
        throw new Error(`Undefined variable "${t.value}"`);
      }
      return val;
    }
    if (t.type === 'ident') {
      consume();
      if (t.value === 'pi') {
        return Math.PI;
      }
      if (t.value === 'e') {
        return Math.E;
      }
      const openParen = peek();
      if (!openParen || openParen.type !== 'lparen') {
        throw new Error(`Expected "(" after ${t.value}`);
      }
      consume();
      const inner = parseExpression();
      const closing = peek();
      if (!closing || closing.type !== 'rparen') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return applyScientificFunction(t.value, inner);
    }
    if (t.type === 'lparen') {
      consume();
      const inner = parseExpression();
      const closing = peek();
      if (!closing || closing.type !== 'rparen') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return inner;
    }
    throw new Error('Invalid syntax');
  }

  try {
    const rawValue = parseExpression();
    if (pos < tokens.length) {
      return { ok: false, error: 'Invalid syntax' };
    }
    if (!Number.isFinite(rawValue)) {
      return { ok: false, error: 'Result out of range' };
    }
    const cleaned = cleanPrecision(rawValue);
    return {
      ok: true,
      value: cleaned,
      formatted: formatNumber(cleaned),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

export function tryEvaluatePreview(
  rawInput: string,
  options: EvaluateOptions = {}
): string | null {
  const normalized = normalizeExpression(rawInput);
  if (!normalized) return null;

  // Avoid flashing syntax error while user is mid-expression like "12 + " or "2^"
  if (/[+\-*/^(]$/.test(normalized)) {
    return null;
  }

  const res = evaluateExpression(rawInput, {
    ...options,
    autoCloseParens: options.autoCloseParens ?? true,
  });
  if (!res.ok) {
    // Surface semantic / unknown variable errors immediately, suppress incomplete paren errors
    if (
      res.error === 'Missing closing parenthesis' ||
      res.error === 'Incomplete expression'
    ) {
      return null;
    }
    return res.error;
  }

  // Only show live "= value" preview if expression has an operator, parens, %, or scientific feature
  if (!/[+\-*/%^()]/.test(normalized) && !usesScientificFeatures(rawInput)) {
    return null;
  }

  return `= ${res.formatted}`;
}

export function appendDigitOrDot(expr: string, char: string, justEvaluated: boolean): string {
  const current = justEvaluated ? '' : expr;
  if (char === '.') {
    // Check last numeric segment for an existing decimal point
    const match = current.match(/([0-9.]+)$/);
    if (match && match[1].includes('.')) {
      return current;
    }
    if (!match) {
      return current ? `${current}0.` : '0.';
    }
    return `${current}.`;
  }
  return `${current}${char}`;
}

export function appendOperator(
  expr: string,
  opDisplay: '÷' | '×' | '−' | '+',
  lastResult: string,
  justEvaluated: boolean
): string {
  const opChar =
    opDisplay === '÷'
      ? '/'
      : opDisplay === '×'
        ? '*'
        : opDisplay === '−'
          ? '-'
          : '+';

  let base = expr.trimEnd();
  if (justEvaluated || (!base && lastResult !== '0')) {
    base = lastResult.replace(/,/g, '');
  }
  if (!base) {
    if (opChar === '-') return '-';
    return `0 ${opChar} `;
  }

  // Replace trailing operator if user taps two operators in a row
  if (/[+\-*/]$/.test(base)) {
    return `${base.slice(0, -1).trimEnd()} ${opChar} `;
  }

  return `${base} ${opChar} `;
}

export function appendPercent(expr: string, lastResult: string, justEvaluated: boolean): string {
  const base = justEvaluated ? lastResult.replace(/,/g, '') : expr;
  if (!base.trim()) return '0%';
  if (base.trimEnd().endsWith('%')) return base;
  if (/[+\-*/^(]\s*$/.test(base)) return base;
  return `${base.trimEnd()}%`;
}

function endsWithValueToken(trimmedExpr: string): boolean {
  return /([0-9.)%πe])$/i.test(trimmedExpr) || /pi$/i.test(trimmedExpr);
}

export function appendScientificFunction(
  expr: string,
  fnName: 'sin' | 'cos' | 'tan' | 'log' | 'ln' | 'sqrt',
  justEvaluated: boolean
): string {
  const displayFn = fnName === 'sqrt' ? '√' : fnName;
  const current = justEvaluated ? '' : expr;
  const trimmed = current.trimEnd();
  if (!trimmed) {
    return `${displayFn}(`;
  }
  if (endsWithValueToken(trimmed)) {
    return `${trimmed} * ${displayFn}(`;
  }
  return `${current}${displayFn}(`;
}

export function appendScientificConstant(
  expr: string,
  constantSymbol: 'π' | 'e',
  justEvaluated: boolean
): string {
  const current = justEvaluated ? '' : expr;
  const trimmed = current.trimEnd();
  if (!trimmed) {
    return constantSymbol;
  }
  if (endsWithValueToken(trimmed)) {
    return `${trimmed} * ${constantSymbol}`;
  }
  return `${current}${constantSymbol}`;
}

export function appendExponent(
  expr: string,
  suffix: '^' | '^2',
  lastResult: string,
  justEvaluated: boolean
): string {
  let base = justEvaluated ? lastResult.replace(/,/g, '') : expr.trimEnd();
  if (!base) {
    base = lastResult && lastResult !== '0' ? lastResult.replace(/,/g, '') : '0';
  }
  if (/[+\-*/^(]$/.test(base)) {
    return expr;
  }
  return `${base}${suffix}`;
}

export function appendParenthesis(
  expr: string,
  paren: '(' | ')',
  justEvaluated: boolean
): string {
  if (paren === ')') {
    const current = justEvaluated ? '' : expr;
    return `${current})`;
  }
  const current = justEvaluated ? '' : expr;
  const trimmed = current.trimEnd();
  if (!trimmed) return '(';
  if (endsWithValueToken(trimmed)) {
    return `${trimmed} * (`;
  }
  return `${current}(`;
}

export function toggleSign(expr: string, lastResult: string, justEvaluated: boolean): string {
  const base = justEvaluated ? lastResult.replace(/,/g, '') : expr.trim();
  if (!base) {
    if (lastResult && lastResult !== '0') {
      const cleanLast = lastResult.replace(/,/g, '');
      return cleanLast.startsWith('-') ? cleanLast.slice(1) : `-${cleanLast}`;
    }
    return '-';
  }

  if (base.startsWith('-(') && base.endsWith(')')) {
    return base.slice(2, -1);
  }

  // Simple standalone number
  if (/^-?[0-9.]+$/.test(base)) {
    return base.startsWith('-') ? base.slice(1) : `-${base}`;
  }

  return `-(${base})`;
}

export function backspaceExpression(expr: string): string {
  if (!expr) return '';
  if (/\s[+\-*/]\s$/.test(expr)) {
    return expr.slice(0, -3);
  }
  const fnMatch = expr.match(/(?:sin|cos|tan|log|ln|sqrt|√)\($/);
  if (fnMatch) {
    return expr.slice(0, -fnMatch[0].length);
  }
  return expr.slice(0, -1);
}
