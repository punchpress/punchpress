const START_OF_IMAGE = 0xff_d8;
const START_OF_SCAN = 0xda;
const END_OF_IMAGE = 0xd9;
const APP0 = 0xe0;
const APP2 = 0xe2;
const JFIF = new TextEncoder().encode("JFIF\0");
const ICC = new TextEncoder().encode("ICC_PROFILE\0");
const JFIF_MIN_LENGTH = 16;

const getSegments = (jpeg: Uint8Array) => {
  const header = new DataView(jpeg.buffer, jpeg.byteOffset, jpeg.byteLength);
  if (jpeg.length < 2 || header.getUint16(0) !== START_OF_IMAGE) {
    throw new Error("Could not read JPEG metadata.");
  }

  const segments: { end: number; marker: number; offset: number }[] = [];
  let offset = 2;
  while (jpeg[offset] === 0xff) {
    while (jpeg[offset + 1] === 0xff) {
      offset++;
    }
    const marker = jpeg[offset + 1];
    if (marker === START_OF_SCAN || marker === END_OF_IMAGE) {
      break;
    }
    const length = header.getUint16(offset + 2);
    const end = offset + 2 + length;
    if (length < 2 || end > jpeg.length) {
      throw new Error("Could not read JPEG metadata.");
    }
    segments.push({ end, marker, offset });
    offset = end;
  }
  return segments;
};

const createJfif = () =>
  new Uint8Array([
    0xff,
    APP0,
    0,
    JFIF_MIN_LENGTH,
    ...JFIF,
    1,
    1,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  ]);

export const addJpegMetadata = <BackingBuffer extends ArrayBufferLike>(
  jpeg: Uint8Array<BackingBuffer>,
  { colorSpace, dpi }: { colorSpace?: PredefinedColorSpace; dpi?: number }
) => {
  const segments = getSegments(jpeg);
  const hasIdentifier = (start: number, identifier: Uint8Array) =>
    identifier.every((value, index) => jpeg[start + 4 + index] === value);

  if (
    colorSpace === "display-p3" &&
    !segments.some(
      ({ marker, offset, end }) =>
        marker === APP2 &&
        end - offset > ICC.length + 6 &&
        hasIdentifier(offset, ICC)
    )
  ) {
    throw new Error("The JPEG encoder did not embed a Display P3 profile.");
  }

  if (dpi === undefined) {
    return jpeg;
  }

  if (!(dpi >= 1 && dpi <= 0xff_ff)) {
    throw new RangeError("JPEG resolution must be between 1 and 65,535 DPI.");
  }

  const jfif = segments.find(
    ({ marker, offset, end }) =>
      marker === APP0 &&
      end - offset >= JFIF_MIN_LENGTH + 2 &&
      hasIdentifier(offset, JFIF)
  );
  const inserted = jfif ? null : createJfif();
  const output = new Uint8Array(jpeg.length + (inserted?.length ?? 0));
  if (inserted) {
    output.set(jpeg.subarray(0, 2));
    output.set(inserted, 2);
    output.set(jpeg.subarray(2), 2 + inserted.length);
  } else {
    output.set(jpeg);
  }

  const density = Math.round(dpi);
  const unitsOffset = (jfif?.offset ?? 2) + 11;
  const densityView = new DataView(output.buffer);
  densityView.setUint8(unitsOffset, 1);
  densityView.setUint16(unitsOffset + 1, density);
  densityView.setUint16(unitsOffset + 3, density);
  return output;
};
