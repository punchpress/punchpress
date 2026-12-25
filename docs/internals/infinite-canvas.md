---
summary: Explains the infinite canvas implementation boundary across react-infinite-viewer, viewport state, canvas coordinate conversion, grid rendering, artboard bitmaps, stage bounds, and pointer dispatch.
read_when:
  - changing canvas pan, zoom, viewport focus, pointer-to-canvas conversion, dot grid, or stage sizing
  - debugging viewport drift, zoom math, canvas placement, or pointer targeting after pan and zoom
---

# Infinite Canvas

The web canvas integrates `react-infinite-viewer` with engine viewport state.

## Owners

- Engine owns camera policy: viewport state, clamping, zoom anchoring,
  pending focus, interaction state, and publication
  (`packages/engine/src/viewport/`).
- The canvas viewer adapter (`use-canvas-viewer.ts`) attaches
  react-infinite-viewer to the engine, reports native viewer scrolls as
  gestures, ends gestures after a short idle, and routes wheel pinch to the
  engine. It also prevents browser page zoom for pinch-wheel events inside
  the editor shell.
- Canvas components render artboards, nodes, overlays, text editor, toolbar,
  and grid, and convert client points through the live camera.

## Rules

- Convert client coordinates to canvas/world coordinates before engine
  dispatch, reading `editor.viewport.zoom` and the viewer at call time.
- Viewport pan and zoom are session state. Document loads fit visible artboards
  and loose artwork once. Groups and vectors outside artboards contribute
  their visible geometry. Clipped children and late font loads cannot move
  the camera. If the viewer is absent, the engine consumes the fit on attachment
  in the canvas layout effect. The adapter measures the space between the
  title bar, panels and tool dock. Later attachments restore the tab camera.
- Every camera change goes through `viewport-move.ts`. Programmatic moves,
  focus, discrete zoom, and wheel pinch call `applyViewport`, which moves the
  viewer (`scrollTo` when zoom is unchanged, nothing when the camera is
  identical), ignores the viewer's own scroll echoes, reads back the camera
  the viewer applied, and publishes it once. Native wheel pans and hand drags
  reach the engine through `syncViewportFromViewer`, which starts a gesture.
- The live camera (`editor.viewport`) and the viewport
  presentation channel update on every change. The store's `viewport` only
  changes outside a viewport interaction; an interaction settles it once
  when it ends. An interaction is an explicit hold (`viewport.setInteracting`,
  used by Navigator drags and scripted motion) or a gesture
  (`viewport.setGestureActive`, ended by the adapter's idle timer). Gesture
  idle never ends a hold; releasing a hold settles everything.
- Discrete zoom commands preserve the center of the unobscured area.
  Document open and manual fit use 24 screen pixels of padding per edge,
  reduced for small windows. Explicit first-placement margins use world units.
- `viewport.navigate` serves commands, shortcuts and layer
  jumps. Fit flights interpolate center and scale along a van Wijk and Nuij
  path, hold camera publication and reuse raster until arrival or interruption.
  Direct input, reduced motion and startup fits never wait for a flight.
- Components that draw camera-dependent chrome (dot grid, artboard labels,
  raster sampling, pixel-grid gates, crop handles, selection overlays) read
  the live camera with `useEditorViewportValue`. Canvas itself does not
  subscribe to zoom; node art and durable placement never follow the camera.
- InfiniteViewer takes no controlled `zoom` prop: its React wrapper replays
  supplied props on every update, which would snap the camera back.
- `editor.viewport.moveTo` cancels pending focus. First-add focus may schedule
  viewport movement; ordinary later placement does not.
- Stage bounds are an interaction surface, not document size.

## Continuous Zoom

- A continuous zoom is a trackpad pinch, ctrl-wheel burst or fit flight. The engine owns its session
  (`viewport/continuous-zoom.ts`): `beginContinuousZoom(owner)` returns a
  token, `endContinuousZoom(token, reason)` ignores stale tokens, and
  `interruptContinuousZoom(reason)` ends whatever is active. It is separate
  from the camera interaction that governs store publication.
- While it is active, the canvas (`use-canvas-zoom-raster.ts`) puts
  `will-change: transform` on each top-level art root (artboard and
  top-level group presentation wrappers, loose top-level shells), so
  Chromium scales the existing raster with the camera instead of
  re-rastering art and filters. The viewer host carries
  `data-zoom-raster-mode="reuse"`. Grids, labels, overlays, and text input
  sit outside those roots and stay exact; exact raster keeps live sampling.
- Ending removes the hints in the same task, which requests one exact raster
  at the final camera, and re-notifies placement consumers. Pans, discrete
  zoom commands (which interrupt), and editing stay exact.
- Wheel events have no gesture end, so the wheel adapter ends reuse after
  two quiet frames: settle starts on the third frame after the last zoom
  event, and 60 Hz input on a 120 Hz display stays one burst. Sparse wheel
  input can split one physical gesture into several bursts.
- Window blur, a hidden tab, viewer detach, any pointer-down, a drag
  preview, discrete zoom, and document or editing-state store changes
  interrupt reuse immediately.

## Artboard Bitmaps

- Artwork renders live while the largest artboard is over 640 device pixels
  on its long edge. Below that, documents with many artboards or layers draw
  unhovered, unselected artboards from cached bitmaps
  (`components/canvas/overview/`). Hundreds of live artboards drop frames
  while panning; bitmaps do not.
- A bitmap must be indistinguishable from the live artboard. Its resolution is
  never below its size on screen, except past 1280 device pixels during a
  continuous zoom, which ends in a live redraw.
- The bitmap painter draws the same `buildElements` tree as the canvas and
  export, and shares shadow, opacity, and blend compositing with the mask
  compositor. It throws on an element it cannot draw. Masked and clipped
  layers stay live.
- Never hide effects or lower raster quality by zoom level.
  `overview-fidelity.spec.ts` compares one print alone and among many.

## Layers

- Idle shells translate in 2D and paint into their parent layer; only shells
  whose own art has active effects stay on `translate3d` layers. Plain
  200-node pinch runs at about 8.3 ms per frame (production, GPU raster).
- A transform preview promotes only its resolved presentation roots, once
  per gesture: a whole-group drag moves one presentation wrapper, so the
  promotion that made 2D shells expensive during the Phase 2d experiment
  (every moving shell over stationary 2D content) no longer occurs.
- Artboards clip with an `overflow: clip` box at their frame, which the
  compositor applies as a plain rect clip; shells carry no clips.
- `will-change: transform` on the stage freezes the raster scale of the
  80,000-unit stage and produced multi-second frames; do not promote it.
