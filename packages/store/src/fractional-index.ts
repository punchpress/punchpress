// Vendored from rocicorp/fractional-indexing (CC0), the same algorithm
// tldraw's `getIndexBetween` wraps. Keys compare with plain `<`, never
// `localeCompare`.

export type IndexKey = string;

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const ZERO = DIGITS[0];
const SMALLEST_INTEGER = `A${ZERO.repeat(26)}`;

export const ZERO_INDEX_KEY: IndexKey = `a${ZERO}`;

export const getIndexBetween = (
  below: IndexKey | null | undefined,
  above: IndexKey | null | undefined
): IndexKey => {
  const a = below ?? null;
  const b = above ?? null;

  if (a !== null) {
    validateKey(a);
  }

  if (b !== null) {
    validateKey(b);
  }

  if (a !== null && b !== null && a >= b) {
    throw new Error(`Index ${a} is not below ${b}.`);
  }

  if (a === null) {
    if (b === null) {
      return ZERO_INDEX_KEY;
    }

    const integerB = getIntegerPart(b);
    const fractionB = b.slice(integerB.length);

    if (integerB === SMALLEST_INTEGER) {
      return integerB + midpoint("", fractionB);
    }

    if (integerB < b) {
      return integerB;
    }

    const decremented = decrementInteger(integerB);

    if (decremented === null) {
      throw new Error("Cannot create an index below the smallest index.");
    }

    return decremented;
  }

  if (b === null) {
    const integerA = getIntegerPart(a);
    const fractionA = a.slice(integerA.length);
    const incremented = incrementInteger(integerA);

    return incremented === null
      ? integerA + midpoint(fractionA, null)
      : incremented;
  }

  const integerA = getIntegerPart(a);
  const fractionA = a.slice(integerA.length);
  const integerB = getIntegerPart(b);
  const fractionB = b.slice(integerB.length);

  if (integerA === integerB) {
    return integerA + midpoint(fractionA, fractionB);
  }

  const incremented = incrementInteger(integerA);

  if (incremented === null) {
    throw new Error("Cannot create an index above the largest index.");
  }

  return incremented < b ? incremented : integerA + midpoint(fractionA, null);
};

export const getIndicesBetween = (
  below: IndexKey | null | undefined,
  above: IndexKey | null | undefined,
  count: number
): IndexKey[] => {
  const a = below ?? null;
  const b = above ?? null;

  if (count <= 0) {
    return [];
  }

  if (count === 1) {
    return [getIndexBetween(a, b)];
  }

  if (b === null) {
    const keys = [getIndexBetween(a, null)];

    while (keys.length < count) {
      keys.push(getIndexBetween(keys.at(-1), null));
    }

    return keys;
  }

  if (a === null) {
    const keys = [getIndexBetween(null, b)];

    while (keys.length < count) {
      keys.push(getIndexBetween(null, keys.at(-1)));
    }

    return keys.reverse();
  }

  const middleCount = Math.floor(count / 2);
  const middle = getIndexBetween(a, b);

  return [
    ...getIndicesBetween(a, middle, middleCount),
    middle,
    ...getIndicesBetween(middle, b, count - middleCount - 1),
  ];
};

export const isValidIndexKey = (key: unknown): key is IndexKey => {
  if (typeof key !== "string" || key.length === 0) {
    return false;
  }

  try {
    validateKey(key);
    return true;
  } catch {
    return false;
  }
};

export const compareIndexKeys = (a: IndexKey, b: IndexKey) => {
  if (a < b) {
    return -1;
  }

  return a > b ? 1 : 0;
};

const midpoint = (a: string, b: string | null): string => {
  if (b !== null && a >= b) {
    throw new Error(`${a} >= ${b}`);
  }

  if (a.slice(-1) === ZERO || (b && b.slice(-1) === ZERO)) {
    throw new Error("Index fractions may not end in zero.");
  }

  if (b) {
    let shared = 0;

    while ((a[shared] || ZERO) === b[shared]) {
      shared += 1;
    }

    if (shared > 0) {
      return b.slice(0, shared) + midpoint(a.slice(shared), b.slice(shared));
    }
  }

  const digitA = a ? DIGITS.indexOf(a[0]) : 0;
  const digitB = b !== null ? DIGITS.indexOf(b[0]) : DIGITS.length;

  if (digitB - digitA > 1) {
    return DIGITS[Math.round(0.5 * (digitA + digitB))];
  }

  if (b && b.length > 1) {
    return b.slice(0, 1);
  }

  return DIGITS[digitA] + midpoint(a.slice(1), null);
};

const getIntegerLength = (head: string) => {
  if (head >= "a" && head <= "z") {
    return head.charCodeAt(0) - "a".charCodeAt(0) + 2;
  }

  if (head >= "A" && head <= "Z") {
    return "Z".charCodeAt(0) - head.charCodeAt(0) + 2;
  }

  throw new Error(`Invalid index head: ${head}`);
};

const getIntegerPart = (key: string) => {
  const length = getIntegerLength(key[0]);

  if (length > key.length) {
    throw new Error(`Invalid index: ${key}`);
  }

  return key.slice(0, length);
};

const validateKey = (key: string) => {
  if (key === SMALLEST_INTEGER) {
    throw new Error(`Invalid index: ${key}`);
  }

  const integer = getIntegerPart(key);
  const fraction = key.slice(integer.length);

  if (fraction.slice(-1) === ZERO) {
    throw new Error(`Invalid index: ${key}`);
  }

  for (const char of key.slice(1)) {
    if (!DIGITS.includes(char)) {
      throw new Error(`Invalid index: ${key}`);
    }
  }
};

const incrementInteger = (integer: string) => {
  const [head, ...digits] = integer.split("");
  let carry = true;

  for (let index = digits.length - 1; carry && index >= 0; index -= 1) {
    const next = DIGITS.indexOf(digits[index]) + 1;

    if (next === DIGITS.length) {
      digits[index] = ZERO;
    } else {
      digits[index] = DIGITS[next];
      carry = false;
    }
  }

  if (!carry) {
    return head + digits.join("");
  }

  if (head === "Z") {
    return `a${ZERO}`;
  }

  if (head === "z") {
    return null;
  }

  const nextHead = String.fromCharCode(head.charCodeAt(0) + 1);

  if (nextHead > "a") {
    digits.push(ZERO);
  } else {
    digits.pop();
  }

  return nextHead + digits.join("");
};

const decrementInteger = (integer: string) => {
  const [head, ...digits] = integer.split("");
  let borrow = true;

  for (let index = digits.length - 1; borrow && index >= 0; index -= 1) {
    const next = DIGITS.indexOf(digits[index]) - 1;

    if (next === -1) {
      digits[index] = DIGITS.slice(-1);
    } else {
      digits[index] = DIGITS[next];
      borrow = false;
    }
  }

  if (!borrow) {
    return head + digits.join("");
  }

  if (head === "a") {
    return `Z${DIGITS.slice(-1)}`;
  }

  if (head === "A") {
    return null;
  }

  const nextHead = String.fromCharCode(head.charCodeAt(0) - 1);

  if (nextHead < "Z") {
    digits.push(DIGITS.slice(-1));
  } else {
    digits.pop();
  }

  return nextHead + digits.join("");
};
