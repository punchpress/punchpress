export const DIGITS =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const ZERO = DIGITS[0];
export const SMALLEST_INTEGER = `A${ZERO.repeat(26)}`;

const getIntegerLength = (head: string) => {
  if (head >= "a" && head <= "z") {
    return head.charCodeAt(0) - "a".charCodeAt(0) + 2;
  }

  if (head >= "A" && head <= "Z") {
    return "Z".charCodeAt(0) - head.charCodeAt(0) + 2;
  }

  throw new Error(`Invalid index head: ${head}`);
};

export const getIntegerPart = (key: string) => {
  const length = getIntegerLength(key[0]);

  if (length > key.length) {
    throw new Error(`Invalid index: ${key}`);
  }

  return key.slice(0, length);
};

export const validateKey = (key: string) => {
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

export const incrementInteger = (integer: string) => {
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

export const decrementInteger = (integer: string) => {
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
