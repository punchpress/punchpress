// btoa works in browsers, Electron renderers, Bun, and Node alike.
export const toBase64 = (bytes: Uint8Array) => {
  let binary = "";

  for (let start = 0; start < bytes.length; start += 0x80_00) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x80_00));
  }

  return btoa(binary);
};
