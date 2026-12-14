import { isCursorInViewport } from "@punchpress/engine";
import type { InstancePresenceRecord } from "@punchpress/punch-schema";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
import { useCursorGlide } from "../../../platform/collaboration/use-cursor-glide";

export const CollaboratorCursor = ({
  presence,
  zoom,
}: {
  presence: InstancePresenceRecord;
  zoom: number;
}) => {
  const { cursor } = presence;
  const isVisible = useEditorViewportValue((editor) =>
    cursor ? isCursorInViewport(editor, cursor) : false
  );

  return cursor && isVisible ? (
    <VisibleCursor
      cursor={cursor}
      key={presence.kind}
      presence={presence}
      zoom={zoom}
    />
  ) : null;
};

const VisibleCursor = ({
  cursor,
  presence,
  zoom,
}: {
  cursor: NonNullable<InstancePresenceRecord["cursor"]>;
  presence: InstancePresenceRecord;
  zoom: number;
}) => {
  const { color, kind, userId, userName } = presence;
  const { root, tip, label } = useCursorGlide(cursor, kind, zoom);
  return (
    <div
      className="absolute top-0 left-0"
      data-collaborator-cursor={userId}
      ref={root}
    >
      <div
        className="origin-top-left"
        style={{ transform: `scale(${1 / zoom})` }}
      >
        <svg
          aria-hidden="true"
          className="absolute -top-[2px] -left-[10px] origin-[10px_2px] overflow-visible drop-shadow-[0_1px_1px_rgba(7,18,55,0.27)]"
          height="24"
          ref={tip}
          width="20"
        >
          <path
            d="M9 2.5Q10 .5 11 2.5L19 21Q19.5 23 17.5 22L10 19L2.5 22Q.5 23 1 21Z"
            fill={color}
            stroke="white"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
        <div
          className="w-max max-w-[120px] truncate rounded-[10px] rounded-tl-[5px] px-2 pt-[3px] pb-1 text-[12px] leading-[15px] font-semibold text-white shadow-sm"
          ref={label}
          style={{ backgroundColor: color }}
        >
          {userName}
        </div>
      </div>
    </div>
  );
};
