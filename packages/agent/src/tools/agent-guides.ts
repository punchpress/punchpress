import { getOptionSpec } from "@punchpress/engine";
import { describeOptionSpec, OPTION_FIELDS, OPTION_ID_BY_FIELD } from "../edit/option-fields";
// Cape `read_guide`: detail an agent pulls only when it needs it. The core
// rules live in AGENT_INSTRUCTIONS, sent once at connect.

export const AGENT_INSTRUCTIONS = `Punch Press is a design canvas for print. A document holds frames (artboards, usually 4500x5400 px print files) and nodes inside them: image (raster, the default), text, shape, group; vector/path nodes can be read and moved but not created.
Start with read_document. Write with edit: one call per batch of related changes, ops applied atomically and in order. Node ids are stable; keep them across calls.
Coordinates are frame-local px. A node's x/y is its own origin (images and frames: top-left; text and shapes: center); read_nodes also gives each node's drawn bounds.
Look with get_screenshot after a batch and once before finishing. Call finish_working when done. The person may be editing at the same time; your writes never enter their undo history.
The person leaves feedback as numbered comment threads: read_comments, then answer_comment with status "fixing" while you work and "fixed" when done (the person resolves). write_comment starts a thread for them.
read_guide topic "ops" lists every op and field.`;

export const AGENT_GUIDES = {
  ops: `# edit ops
Each op is an object in \`ops\`. Omitted parentId = the target frame (\`frame\` argument, else the frame holding the selection, else the only frame).

create frame:  {"op":"create","node":{"type":"frame","name":"Front","width":4500,"height":5400,"background":"#ffffff"}}  (x/y default: right of the last frame)
create text:   {"op":"create","node":{"type":"text","id":"title","text":"HELLO","x":2250,"y":900,"fontSize":420,"font":{"family":"Inter","style":"Bold"},"fill":"#111111"}}
               optional: tracking (1/1000 em), rotation, opacity, warp {"kind":"arch","bend":0.4} | {"kind":"wave","amplitude":24,"cycles":1} | {"kind":"slant","rise":-120} | {"kind":"circle",...}, appearance (full fill/stroke stack)
               arch bend moves the middle of the line by bend × half the text height (-2..2): 0.4 is gentle, 1 is a clear arch, negative arches upward. A long one-line title needs ~1 to read as curved.
create shape:  {"op":"create","node":{"type":"shape","shape":"ellipse","width":800,"height":800,"x":2250,"y":2700,"fill":"#ffcc00"}}  shape: polygon (a rectangle) | ellipse | star; cornerRadius
create group:  {"op":"create","node":{"type":"group","name":"Badge","childIds":["a","b"]}}  (children must share a parent)
place_image:   {"op":"place_image","source":{"url":"https://..."},"x":0,"y":0,"width":4500}  source: url | dataUrl (PNG/JPEG) | assetId; width/height default to the image's pixels
update:        {"op":"update","id":"title","text":"HI","fontSize":380,"x":2250}  any record field; x/y/rotation/scaleX/scaleY/opacity/visible; font; fill (replaces fills with one solid color, keeps strokes). Images: width/height scale the layer, pixels stay. Moving a frame moves its contents.
move:          {"op":"move","ids":["title"],"parentId":"<frame or group id or root>","index":0}  reparent or reorder; nodes keep their position on the canvas. index 0 = bottom.
delete:        {"op":"delete","ids":["title"]}  removes descendants too; a group left empty goes away.

Ids: pass your own \`id\` on create to reference it later in the same batch; otherwise the result lists created ids.
Fonts: name one from list_fonts. Unknown or ambiguous fonts fail; nothing is substituted.`,
  print: `# print frames
Print files are 4500x5400 px frames (15x18 in at 300 dpi). Keep artwork inside the frame; a transparent background (background null) prints no ink.
Images are the default content. Generated art goes in with place_image at full frame size: {"op":"place_image","source":{"url":"..."},"x":0,"y":0,"width":4500}.
export_frame writes the print file at scale 1 (full size); get_screenshot is a downscaled look.`,
} as const;

// Generated from the host option specs, so the ranges an agent reads are the
// ones a host panel enforces.
export const getOptionsGuide = () =>
  [
    "# option fields",
    "create and update parse these fields like the host's option panel: numbers clamp to the range, colors normalize to #rrggbb.",
    ...OPTION_FIELDS.map((field) => {
      const spec = getOptionSpec(OPTION_ID_BY_FIELD[field]);
      return spec ? `${field}: ${describeOptionSpec(spec)}` : null;
    }).filter(Boolean),
  ].join("\n");
