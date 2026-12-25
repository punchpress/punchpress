import { getOptionSpec } from "@punchpress/engine";
import {
  describeOptionSpec,
  OPTION_FIELDS,
  OPTION_ID_BY_FIELD,
} from "../edit/option-fields";

export const AGENT_INSTRUCTIONS = `Punch Press is a design canvas for print. A document holds frames (artboards, usually 4500x5400 px print files) and nodes inside them: text, shape, group, path, vector and image. Use place_svg for editable illustration, place_image for pixels, and effects for shadows on live text.
Start with read_document. In the desktop app, open_document starts a new .design file or opens one by path, and save_document writes it; edits are not on disk until then. Write with edit: one call per batch of related changes, ops applied atomically and in order. Node ids are stable; keep them across calls.
Use preview_fonts to compare lettering without changing the canvas. duplicate_frame copies a design and returns an old-to-new idMap.
Coordinates are frame-local px. A node's x/y is its own origin (images and frames: top-left; text and shapes: center); read_nodes and read_selection take detail "summary" for layout (bounds and conservative inkBounds including effects, before ancestor clipping). Omit detail for complete editable records.
Look with get_screenshot after a batch and once before finishing. Call finish_working when done. The person may be editing at the same time; your writes never enter their undo history.
The person leaves feedback as numbered comment threads: read_comments, then answer_comment with status "fixing" while you work and "fixed" when done (the person resolves). write_comment starts a thread for them.
read_guide topic "ops" lists every op and field.`;

export const AGENT_GUIDES = {
  ops: `# edit ops
Own document (desktop app): open_document {"path":"/Users/me/shirts/new.design","create":true}, edit, get_screenshot, save_document. Leave out create to open an existing file.

Each op is an object in \`ops\`. Omitted parentId = the target frame (\`frame\` argument, else the frame holding the selection, else the only frame).

create frame:  {"op":"create","node":{"type":"frame","name":"Front","width":4500,"height":5400,"background":"#ffffff"}}  (x/y default: right of the last frame)
duplicate:     {"op":"duplicate_frame","frame":"front","id":"variant","name":"Alternate"}  (source frame defaults to the target; optional canvas x/y default to right of all frames at source y)
               The edit result lists duplicates in op order: {frameId, idMap} for each copy, including the frame and every descendant. Assets are shared. Use the new frame id in this batch or its mapped layer ids in the next.
create text:   {"op":"create","node":{"type":"text","id":"title","text":"HELLO","x":2250,"y":900,"fontSize":420,"font":{"family":"Inter","style":"Bold"},"fill":"#111111"}}
               optional: tracking (1/1000 em), rotation, opacity, warp {"kind":"arch","bend":0.4} | {"kind":"wave","amplitude":24,"cycles":1} | {"kind":"slant","rise":-120} | {"kind":"circle",...}, appearance (full fill/stroke stack)
               arch bend moves the middle of the line by bend × half the text height (-2..2): 0.4 is gentle, 1 is a clear arch, negative arches upward. A long one-line title needs ~1 to read as curved.
create shape:  {"op":"create","node":{"type":"shape","shape":"ellipse","width":800,"height":800,"x":2250,"y":2700,"fill":"#ffcc00"}}  shape: polygon (a rectangle) | ellipse | star; cornerRadius
create group:  {"op":"create","node":{"type":"group","name":"Badge","childIds":["a","b"]}}  (children must share a parent)
effects:       On create text/shape/group or update an effect owner, use one live node with up to four effects, back to front within each kind. Example:
               {"op":"update","id":"title","effects":[{"kind":"drop-shadow","color":"#bb3241","x":-36,"y":94},{"kind":"drop-shadow","color":"#ff5548","x":-16,"y":52}]}
               Each offset is from the original, in local px. Optional blur (radius, default 0 for hard print edges), opacity (0..1, default 1), enabled (default true), unique id (default shadow-N). Use x:0,y:0 with blur for a glow. Replace the whole list, [] clears it. On paths inside vectors use the vector owner.
extrusion:     {"op":"update","id":"title","effects":[{"kind":"extrude","id":"far","color":"#bc3148","x":-60,"y":96},{"kind":"extrude","id":"near","color":"#ff6848","x":-30,"y":48}]}
               Continuous SVG sides from the fill of text, shapes and standalone paths. Use one depth or layer longer then shorter for bands. Same options as shadow except blur. Shadows cast from face plus depth. Preserve ids when editing.
outline:       On text, shape or standalone path, "outline":{"color":"#116655","width":12} replaces strokes with a round outside stroke, keeping fills. null clears strokes. Effects and outlines use lowercase #rrggbb.
place_svg:     {"op":"place_svg","id":"leaf","name":"Palm","x":100,"y":200,"svg":"<svg width='200' height='100'><path d='M0 90 Q80 0 200 30 Z' fill='#15aa89'/></svg>"}
               Inline vector geometry only. Set size in SVG width/height and viewBox. x/y place the viewport top-left in frame px (default 0,0). Optional parentId and index. id names the new group. Read its editable children with read_nodes. Import issues reject the batch. Create text and images separately.
place_image:   {"op":"place_image","source":{"path":"/Users/me/art.png"},"x":0,"y":0,"width":4500}  source: path (absolute, PNG/JPEG on this computer, desktop app only) | url | dataUrl | assetId; width/height default to the image's pixels
update:        {"op":"update","id":"title","text":"HI","fontSize":380,"x":2250}  any record field; x/y/rotation/scaleX/scaleY/opacity/visible; font; fill (replaces fills with one solid color, keeps strokes). Images: width/height scale the layer, pixels stay. Moving a frame moves its contents.
move:          {"op":"move","ids":["title"],"parentId":"<frame or group id or root>","index":0}  reparent or reorder; nodes keep their position on the canvas. index 0 = bottom.
delete:        {"op":"delete","ids":["title"]}  removes descendants too; a group left empty goes away.

Ids: pass your own \`id\` on create to reference it later in the same batch; otherwise the result lists created ids.
Fonts: name one from list_fonts. Unknown or ambiguous fonts fail; nothing is substituted.`,
  print: `# print frames
Print files are 4500x5400 px frames (15x18 in at 300 dpi). Keep artwork inside the frame; a transparent background (background null) prints no ink.
Keep lettering editable. Use place_svg for vector ornaments. Raster art goes in with place_image at full frame size: {"op":"place_image","source":{"path":"/Users/me/art.png"},"x":0,"y":0,"width":4500}.
export_frame writes the print file at scale 1 (full size); get_screenshot is a downscaled look.`,
} as const;

export const getOptionsGuide = () =>
  [
    "# option fields",
    "create and update parse these fields like the host's option panel: numbers clamp to the range, colors normalize to #rrggbb.",
    ...OPTION_FIELDS.map((field) => {
      const spec = getOptionSpec(OPTION_ID_BY_FIELD[field]);
      return spec ? `${field}: ${describeOptionSpec(spec)}` : null;
    }).filter(Boolean),
  ].join("\n");
