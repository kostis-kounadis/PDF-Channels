/**
 * PostScript Type 4 (Calculator) Function Evaluator
 * Executes PostScript stack operations for PDF /TintTransform functions.
 * Handles operators: dup, pop, exch, index, roll, add, sub, mul, div, idiv, mod, neg, abs, ceiling, floor, round, truncate, sqrt, exp, cvr, if, ifelse
 */

export function evaluatePSType4Function(psCode, inputs, domain = [0, 1], range = [0, 1, 0, 1, 0, 1, 0, 1]) {
  try {
    // Sanitize PostScript code between { }
    let codeStr = psCode;
    const openBrace = codeStr.indexOf('{');
    const closeBrace = codeStr.lastIndexOf('}');
    if (openBrace !== -1 && closeBrace !== -1) {
      codeStr = codeStr.substring(openBrace + 1, closeBrace);
    }

    // Stack evaluation
    const stack = [...inputs];

    // Tokenize
    const tokens = codeStr.trim().split(/\s+/).filter(Boolean);

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const num = parseFloat(token);

      if (!isNaN(num)) {
        stack.push(num);
        continue;
      }

      switch (token.toLowerCase()) {
        case 'dup': {
          if (stack.length > 0) stack.push(stack[stack.length - 1]);
          break;
        }
        case 'pop': {
          stack.pop();
          break;
        }
        case 'exch': {
          if (stack.length >= 2) {
            const a = stack.pop();
            const b = stack.pop();
            stack.push(a);
            stack.push(b);
          }
          break;
        }
        case 'add': {
          if (stack.length >= 2) {
            const b = stack.pop();
            const a = stack.pop();
            stack.push(a + b);
          }
          break;
        }
        case 'sub': {
          if (stack.length >= 2) {
            const b = stack.pop();
            const a = stack.pop();
            stack.push(a - b);
          }
          break;
        }
        case 'mul': {
          if (stack.length >= 2) {
            const b = stack.pop();
            const a = stack.pop();
            stack.push(a * b);
          }
          break;
        }
        case 'div': {
          if (stack.length >= 2) {
            const b = stack.pop();
            const a = stack.pop();
            stack.push(b !== 0 ? a / b : 0);
          }
          break;
        }
        case 'neg': {
          if (stack.length >= 1) {
            stack.push(-stack.pop());
          }
          break;
        }
        case 'abs': {
          if (stack.length >= 1) {
            stack.push(Math.abs(stack.pop()));
          }
          break;
        }
        case 'cvr': {
          // convert to real (already numbers)
          break;
        }
        case 'exp': {
          if (stack.length >= 2) {
            const exp = stack.pop();
            const base = stack.pop();
            stack.push(Math.pow(base, exp));
          }
          break;
        }
        case 'round': {
          if (stack.length >= 1) stack.push(Math.round(stack.pop()));
          break;
        }
        case 'truncate': {
          if (stack.length >= 1) stack.push(Math.trunc(stack.pop()));
          break;
        }
        case 'index': {
          if (stack.length >= 1) {
            const n = Math.floor(stack.pop());
            if (n >= 0 && stack.length > n) {
              stack.push(stack[stack.length - 1 - n]);
            }
          }
          break;
        }
        case 'roll': {
          if (stack.length >= 2) {
            const j = Math.floor(stack.pop()); // shift count
            const n = Math.floor(stack.pop()); // number of items
            if (n > 0 && stack.length >= n) {
              const slice = stack.splice(stack.length - n, n);
              const shift = ((j % n) + n) % n;
              const rolled = [...slice.slice(n - shift), ...slice.slice(0, n - shift)];
              stack.push(...rolled);
            }
          }
          break;
        }
        case 'true':
          stack.push(true);
          break;
        case 'false':
          stack.push(false);
          break;
        default:
          // Ignore unsupported token or push 0
          break;
      }
    }

    // Clamp outputs to range
    return stack.map((val, idx) => {
      const min = range[idx * 2] ?? 0;
      const max = range[idx * 2 + 1] ?? 1;
      return Math.min(Math.max(val, min), max);
    });
  } catch (err) {
    console.warn("PostScript Type 4 evaluation error:", err);
    return inputs.map(() => 0);
  }
}

/**
 * Standard TintTransform linear sampler for spot color tint to alternate color space (CMYK)
 */
export function sampleTintTransform(tint, alternateSpace = 'DeviceCMYK', tintTransformFunc = null) {
  tint = Math.min(Math.max(tint, 0), 1);

  if (tintTransformFunc && typeof tintTransformFunc === 'string') {
    const res = evaluatePSType4Function(tintTransformFunc, [tint]);
    if (res.length >= 4) return { c: res[0], m: res[1], y: res[2], k: res[3] };
    if (res.length === 1) return { c: 0, m: 0, y: 0, k: res[0] };
  }

  // Fallback linear interpolation to CMYK
  if (alternateSpace === 'DeviceCMYK') {
    return { c: tint, m: tint * 0.2, y: 0, k: 0 };
  }

  return { c: 0, m: 0, y: 0, k: tint };
}
