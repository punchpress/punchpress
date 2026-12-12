import { isCursorInViewport } from "@punchpress/engine";
import type { InstancePresenceRecord } from "@punchpress/punch-schema";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";

// tldraw `DefaultCursor`: the arrow glyph with a name tag, at the
// collaborator's world point and a constant screen size. Agent cursors
// glide between the stops of their walk; person cursors track live.
export const CollaboratorCursor = ({
  presence,
  zoom,
}: {
  presence: InstancePresenceRecord;
  zoom: number;
}) => {
  const { color, cursor, kind, userId, userName } = presence;
  const isVisible = useEditorViewportValue((editor) =>
    cursor ? isCursorInViewport(editor, cursor) : false
  );

  if (!(cursor && isVisible)) {
    return null;
  }

  return (
    <div
      className={`absolute top-0 left-0 origin-top-left ${kind === "agent" ? "transition-transform duration-300 ease-out" : ""}`}
      data-collaborator-cursor={userId}
      style={{
        transform: `translate(${cursor.x}px, ${cursor.y}px) scale(${1 / zoom})`,
      }}
    >
      <svg aria-hidden="true" className="overflow-visible" height="1" width="1">
        <g fill="rgba(0,0,0,.2)" transform="translate(-11,-9)">
          <path d="m12 24.4219v-16.015l11.591 11.619h-6.781l-.411.124z" />
          <path d="m21.0845 25.0962-3.605 1.535-4.682-11.089 3.686-1.553z" />
        </g>
        <g fill="white" transform="translate(-12,-10)">
          <path d="m12 24.4219v-16.015l11.591 11.619h-6.781l-.411.124z" />
          <path d="m21.0845 25.0962-3.605 1.535-4.682-11.089 3.686-1.553z" />
        </g>
        <g fill={color} transform="translate(-12,-10)">
          <path d="m19.751 24.4155-1.844.774-3.1-7.374 1.841-.775z" />
          <path d="m13 10.814v11.188l2.969-2.866.428-.139h4.768z" />
        </g>
      </svg>
      <div
        className="absolute top-4 left-[13px] max-w-[120px] overflow-hidden rounded-[3px] px-1.5 py-[3px] text-[12px] leading-none font-medium text-ellipsis whitespace-nowrap text-white"
        style={{ backgroundColor: color }}
      >
        {userName}
      </div>
    </div>
  );
};
