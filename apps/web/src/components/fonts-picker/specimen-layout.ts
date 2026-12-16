export const sheetWidth = 352;
const padding = 18;
const sampleGutter = 14;
const lineHeight = 1.18;

export const specimenLayout = (
  text: string,
  columns: number,
  size: number,
  inspecting: boolean
) => {
  const copy = text.trim().replace(/\s+/gu, " ") || "Aa Bb 123";
  const width = (sheetWidth - padding) / columns - sampleGutter;
  let em = 0;
  for (const letter of copy) {
    em +=
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
        letter
      )
        ? 1
        : 0.65;
  }
  const estimatedWidth = (em * size) / (inspecting ? 1 : 1.25);
  const lines = Math.min(size > 32 ? 3 : 4, Math.ceil(estimatedWidth / width));
  return {
    copy: inspecting && lines === 2 ? splitPhrase(copy) : copy,
    lines,
    lineHeight,
  };
};

const splitPhrase = (text: string) => {
  const middle = Math.floor(text.length / 2);
  const left = text.lastIndexOf(" ", middle);
  const right = text.indexOf(" ", middle);
  const split =
    left < 0 || (right >= 0 && right - middle <= middle - left) ? right : left;
  return split < 0 ? text : text.slice(0, split) + "\n" + text.slice(split + 1);
};
