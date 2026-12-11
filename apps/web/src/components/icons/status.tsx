import { glyph } from "./icon";
export const InfoIcon = glyph(
  <path d="M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM11 11h1v5m-1 0h2m-1-9v.2" />
);
export const WarningIcon = glyph(
  <path d="M10 4q2-3 4 0l8 14q1 2-2 2H4q-3 0-2-2ZM12 9v4m0 3v.2" />
);
export const ErrorIcon = glyph(
  <path d="M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 7v6m0 3v.2" />
);
export const SuccessIcon = glyph(
  <path d="M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM7.5 12l3 3 6-6" />
);
export const LoadingIcon = glyph(
  <g fill="currentColor" stroke="none">
    {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
      <path
        d="M12 8.5C11 8.5 9.6 5.4 9.9 3.7a2.1 2.1 0 0 1 4.2.5C14.1 6 13 8.5 12 8.5Z"
        key={index}
        opacity={0.23 + index * 0.11}
        transform={`rotate(${index * 45} 12 12)`}
      />
    ))}
  </g>
);
export const PlayIcon = glyph(
  <path d="M6 5q0-3 3-1l11 6.5q2.5 1.5 0 3L9 20q-3 2-3-1Z" />
);
export const SendIcon = glyph(
  <path d="M3 11 20 3q2-1 1 1l-7 17q-.8 1.5-1.6 0L10 14l-7-1.5q-2-.5 0-1.5Zm7 3L20 4" />
);
export const SoundIcon = glyph(
  <path d="M3 10q0-2 2-2h2l5-4q1-.8 1 1v14q0 2-1 1l-5-4H5q-2 0-2-2Zm13-1q3 3 0 6m3-9q6 6 0 12" />
);
export const MuteIcon = glyph(
  <path d="M3 10q0-2 2-2h2l5-4q1-.8 1 1v14q0 2-1 1l-5-4H5q-2 0-2-2Zm14 0 5 5m0-5-5 5" />
);
