import { useCallback, useEffect, useRef } from 'react';

import {
  CAMERA_FOLLOW_LERP,
  CAMERA_FOLLOW_SNAP_THRESHOLD,
  FIT_CHROME_X_PX,
  FIT_CHROME_Y_PX,
  FIT_WIDE_SCREEN_PX,
  OFFICE_CANVAS_TEST_ID,
  PAN_MARGIN_FRACTION,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_SCROLL_THRESHOLD,
} from '../../constants.js';
import { unlockAudio } from '../../notificationSound.js';
import { isBrowserRuntime } from '../../runtime.js';
import { transport } from '../../transport/index.js';
import { furnitureAt } from '../editor/editorActions.js';
import { buildEditorRenderState } from '../editor/editorRenderState.js';
import type { EditorState, SelectionButton } from '../editor/editorState.js';
import { startGameLoop } from '../engine/gameLoop.js';
import type { OfficeState } from '../engine/officeState.js';
import type { EditorRenderState, SelectionRenderState } from '../engine/renderer.js';
import { renderFrame, screenMonitorAt } from '../engine/renderer.js';
import type { ButtonBounds } from '../engine/selectionButtons.js';
import { selectionButtonAt as buttonAt } from '../engine/selectionButtons.js';
import type { OfficeLayout } from '../types.js';
import { TileType } from '../types.js';
import { EditTool, TILE_SIZE } from '../types.js';
import { computeNormalModeCursor } from './officeCanvasCursor.js';
import { useCanvasTouchGestures } from './useCanvasTouchGestures.js';

/**
 * Cursor for a furniture drag that has started moving: 'copy' — the platform's
 * own duplicate-drag affordance — while Alt makes the drop a copy, 'grabbing'
 * for a move. Set wherever dragDuplicate changes, so the cursor never claims a
 * move the drop would turn into a copy (or the reverse).
 */
function dragMoveCursor(editorState: EditorState): string {
  return editorState.dragDuplicate ? 'copy' : 'grabbing';
}

interface OfficeCanvasProps {
  officeState: OfficeState;
  onClick: (agentId: number) => void;
  isEditMode: boolean;
  editorState: EditorState;
  onEditorTileAction: (col: number, row: number) => void;
  onEditorEraseAction: (col: number, row: number) => void;
  onEditorSelectionChange: () => void;
  onDeleteSelected: () => void;
  onRotateSelected: () => void;
  /** A furniture drag released with the item's top-left over (col,row);
   *  `duplicate` when Alt was held. The handler decides what that commits. */
  onDrop: (uid: string, col: number, row: number, opts: { duplicate: boolean }) => void;
  editorTick: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  panRef: React.MutableRefObject<{ x: number; y: number }>;
  /** Whether the area overlay + labels should render (settings toggle OR active edit). */
  showAreas: boolean;
  /** Currently-selected area label in the editor (alpha-bumped overlay). null otherwise. */
  activeAreaLabel: string | null;
  /** Mobile two-step tap: the first tap on a character selects it (camera
   *  follow + status label), and only a second tap on the already-selected
   *  character fires onClick (opens its terminal). Desktop keeps single-click
   *  focus with tap-again-to-deselect. */
  tapSelectsFirst?: boolean;
  /** The viewer's own character ("Who are you"): a click on the floor walks it
   *  there. null = none picked. */
  meId?: number | null;
  /** A live screen monitor was clicked: show that character's screen large. */
  onOpenScreen?: (id: number) => void;
}

export function OfficeCanvas({
  officeState,
  onClick,
  isEditMode,
  editorState,
  onEditorTileAction,
  onEditorEraseAction,
  onEditorSelectionChange,
  onDeleteSelected,
  onRotateSelected,
  onDrop,
  editorTick: _editorTick,
  zoom,
  onZoomChange,
  panRef,
  showAreas,
  activeAreaLabel,
  tapSelectsFirst = false,
  meId = null,
  onOpenScreen,
}: OfficeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Shared office: this browser drives its own character and tells the others.
  useEffect(() => {
    officeState.setMe(
      meId,
      isBrowserRuntime ? (move) => transport.send({ type: 'agentWalk', ...move }) : null,
    );
    return () => officeState.setMe(null, null);
  }, [officeState, meId]);

  // Shared office: the pet-leading browser tells the others where pets go.
  useEffect(() => {
    if (!isBrowserRuntime) return;
    officeState.setPetMoveSink((move) => transport.send({ type: 'petWalk', ...move }));
    return () => officeState.setPetMoveSink(null);
  }, [officeState]);
  const offsetRef = useRef({ x: 0, y: 0 });
  // Middle-mouse pan state (imperative, no re-renders)
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ mouseX: 0, mouseY: 0, panX: 0, panY: 0 });
  // Delete/rotate button bounds (updated each frame by renderer)
  const deleteButtonBoundsRef = useRef<ButtonBounds | null>(null);
  const rotateButtonBoundsRef = useRef<ButtonBounds | null>(null);
  // Right-click erase dragging
  const isEraseDraggingRef = useRef(false);
  // Zoom scroll accumulator for trackpad pinch sensitivity
  const zoomAccumulatorRef = useRef(0);
  // Which layout (cols x rows) the view was last auto-fitted to. Re-fits when
  // the dimensions change — crucially when the SAVED layout arrives after the
  // first frames already fitted against the small default layout.
  const fittedDimsRef = useRef('');
  /** The zoom panRef was last expressed at (see the render's zoom rescale). */
  const panZoomRef = useRef(zoom);
  /** Container size at the last ResizeObserver tick ("WxH"), to tell a real
   *  resize apart from observe()'s initial callback. */
  const lastContainerSizeRef = useRef('');
  // Clamp pan so the map edge can't go past a margin inside the viewport
  const clampPan = useCallback(
    (px: number, py: number): { x: number; y: number } => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: px, y: py };
      const layout = officeState.getLayout();
      const mapW = layout.cols * TILE_SIZE * zoom;
      const mapH = layout.rows * TILE_SIZE * zoom;
      const marginX = canvas.width * PAN_MARGIN_FRACTION;
      const marginY = canvas.height * PAN_MARGIN_FRACTION;
      const maxPanX = mapW / 2 + canvas.width / 2 - marginX;
      const maxPanY = mapH / 2 + canvas.height / 2 - marginY;
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, px)),
        y: Math.max(-maxPanY, Math.min(maxPanY, py)),
      };
    },
    [officeState, zoom],
  );

  // Resize canvas backing store to device pixels (no DPR transform on ctx)
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    // No ctx.scale(dpr) — we render directly in device pixels
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    resizeCanvas();

    const loop = startGameLoop(canvas, {
      update: (dt) => {
        officeState.update(dt);
      },
      render: (ctx) => {
        // Canvas dimensions are in device pixels
        const w = canvas.width;
        const h = canvas.height;

        // Auto-fit: pick the largest integer zoom at which the whole map fits the
        // viewport, and recenter (pan 0) — so the office is fully visible without
        // manual panning. Runs once per layout SIZE (re-fitting when the saved
        // layout arrives and replaces the default one); manual zoom afterwards is
        // preserved until the layout dimensions change. Guard on a settled,
        // full-size canvas so we don't fit against an un-laid-out frame.
        if (!isEditMode && w >= 200 && h >= 200) {
          const layout = officeState.getLayout();
          const dims = `${layout.cols}x${layout.rows}`;
          if (layout.cols > 0 && layout.rows > 0 && fittedDimsRef.current !== dims) {
            // Largest integer zoom that still fits BOTH dimensions exactly — no
            // safety factor, so the map fills as much of the viewport as the
            // pixel grid allows (~80-100% of the limiting dimension).
            // The room left by the office's chrome: the top bar and the
            // bottom toolbar (both edges, so the map stays centred at pan 0),
            // and on a wide screen the card column at the side.
            const dpr = window.devicePixelRatio || 1;
            const padY = FIT_CHROME_Y_PX * dpr * 2;
            // (The phone shell keeps its cards below the office, not beside it.)
            const padX =
              !tapSelectsFirst && w / dpr > FIT_WIDE_SCREEN_PX ? FIT_CHROME_X_PX * dpr * 2 : 0;
            const fit = Math.max(
              ZOOM_MIN,
              Math.min(
                ZOOM_MAX,
                Math.floor(
                  Math.min(
                    Math.max(1, w - padX) / contentBounds(layout).w,
                    Math.max(1, h - padY) / contentBounds(layout).h,
                  ),
                ),
              ),
            );
            fittedDimsRef.current = dims;
            panRef.current = homePan(layout, fit);
            panZoomRef.current = fit;
            if (fit !== zoom) {
              onZoomChange(fit);
              return; // redraw next frame at the fitted zoom
            }
          }
        }

        // A zoom (buttons, wheel, pinch) keeps the point at the viewport's
        // centre where it was: the pan is in screen px, so it scales with zoom.
        if (panZoomRef.current !== zoom) {
          const k = zoom / panZoomRef.current;
          panRef.current = { x: panRef.current.x * k, y: panRef.current.y * k };
          panZoomRef.current = zoom;
        }

        const editorRender: EditorRenderState | undefined = isEditMode
          ? buildEditorRenderState(editorState, officeState.getLayout())
          : undefined;

        // Camera: smoothly center on the followed agent, or — while the greeter
        // is speaking the Intro — on the character+bubble center the IntroBubble
        // overlay feeds via greeterCameraTarget. An explicit follow (clicking an
        // agent) outranks the greeter target; a manual pan cancels both.
        const followCh =
          officeState.cameraFollowId !== null
            ? officeState.characters.get(officeState.cameraFollowId)
            : undefined;
        const cameraFocus = followCh ?? officeState.greeterCameraTarget;
        if (cameraFocus) {
          const layout = officeState.getLayout();
          const mapW = layout.cols * TILE_SIZE * zoom;
          const mapH = layout.rows * TILE_SIZE * zoom;
          // Never pan the map off-centre: an axis the map fits stays centred
          // (pan 0); a larger one follows only until the map's edge reaches
          // the viewport's, so no empty space opens beside the office.
          const home = homePan(layout, zoom);
          const content = contentBounds(layout);
          const targetX = clampFollowAxis(
            mapW / 2 - cameraFocus.x * zoom,
            home.x,
            content.w * zoom,
            w,
          );
          const targetY = clampFollowAxis(
            mapH / 2 - cameraFocus.y * zoom,
            home.y,
            content.h * zoom,
            h,
          );
          const dx = targetX - panRef.current.x;
          const dy = targetY - panRef.current.y;
          if (
            Math.abs(dx) < CAMERA_FOLLOW_SNAP_THRESHOLD &&
            Math.abs(dy) < CAMERA_FOLLOW_SNAP_THRESHOLD
          ) {
            panRef.current = { x: targetX, y: targetY };
          } else {
            panRef.current = {
              x: panRef.current.x + dx * CAMERA_FOLLOW_LERP,
              y: panRef.current.y + dy * CAMERA_FOLLOW_LERP,
            };
          }
        }

        // Build selection render state
        const selectionRender: SelectionRenderState = {
          selectedAgentId: officeState.selectedAgentId,
          hoveredAgentId: officeState.hoveredAgentId,
          hoveredTile: officeState.hoveredTile,
          seats: officeState.seats,
          characters: officeState.characters,
        };

        const layout = officeState.getLayout();
        const { offsetX, offsetY } = renderFrame(
          ctx,
          w,
          h,
          officeState.tileMap,
          officeState.furniture,
          officeState.getCharacters(),
          zoom,
          panRef.current.x,
          panRef.current.y,
          selectionRender,
          editorRender,
          layout.tileColors,
          layout.cols,
          layout.rows,
          layout.carpetTiles,
          layout.areas,
          layout.areaTiles,
          showAreas,
          activeAreaLabel,
          officeState.pets,
        );
        offsetRef.current = { x: offsetX, y: offsetY };

        // Store delete/rotate button bounds for hit-testing
        deleteButtonBoundsRef.current = editorRender?.deleteButtonBounds ?? null;
        rotateButtonBoundsRef.current = editorRender?.rotateButtonBounds ?? null;
      },
    });

    // Resizing clears the canvas after this frame's render ran, so draw again
    // at once: a container that grows or shrinks every frame (the sidebar
    // sliding) would otherwise flash blank.
    const observer = new ResizeObserver((entries) => {
      resizeCanvas();
      // Re-fit ONLY when the container actually changed size. The observer also
      // fires once on observe() every time this effect re-runs (e.g. after a
      // manual zoom change) — clearing the latch then would override the zoom.
      const rect = entries[0]?.contentRect;
      const sig = rect ? `${Math.round(rect.width)}x${Math.round(rect.height)}` : '';
      if (sig && sig !== lastContainerSizeRef.current) {
        if (lastContainerSizeRef.current !== '') fittedDimsRef.current = '';
        lastContainerSizeRef.current = sig;
      }
      loop.redraw();
    });
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      loop.stop();
      observer.disconnect();
    };
  }, [
    officeState,
    resizeCanvas,
    isEditMode,
    editorState,
    _editorTick,
    zoom,
    panRef,
    showAreas,
    activeAreaLabel,
    tapSelectsFirst,
  ]);

  // Convert CSS mouse coords to world (sprite pixel) coords
  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      // CSS coords relative to canvas
      const cssX = clientX - rect.left;
      const cssY = clientY - rect.top;
      // Convert to device pixels
      const deviceX = cssX * dpr;
      const deviceY = cssY * dpr;
      // Convert to world (sprite pixel) coords
      const worldX = (deviceX - offsetRef.current.x) / zoom;
      const worldY = (deviceY - offsetRef.current.y) / zoom;
      return { worldX, worldY, screenX: cssX, screenY: cssY, deviceX, deviceY };
    },
    [zoom],
  );

  const screenToTile = useCallback(
    (clientX: number, clientY: number): { col: number; row: number } | null => {
      const pos = screenToWorld(clientX, clientY);
      if (!pos) return null;
      const col = Math.floor(pos.worldX / TILE_SIZE);
      const row = Math.floor(pos.worldY / TILE_SIZE);
      const layout = officeState.getLayout();
      // In edit mode with floor/wall/erase tool, extend valid range by 1 for ghost border
      if (
        isEditMode &&
        (editorState.activeTool === EditTool.TILE_PAINT ||
          editorState.activeTool === EditTool.WALL_PAINT ||
          editorState.activeTool === EditTool.ERASE)
      ) {
        if (col < -1 || col > layout.cols || row < -1 || row > layout.rows) return null;
        return { col, row };
      }
      if (col < 0 || col >= layout.cols || row < 0 || row >= layout.rows) return null;
      return { col, row };
    },
    [screenToWorld, officeState, isEditMode, editorState],
  );

  /** Which of the selected item's buttons is under these device-pixel coords. */
  const selectionButtonAt = useCallback(
    (deviceX: number, deviceY: number): SelectionButton | null =>
      buttonAt(
        { delete: deleteButtonBoundsRef.current, rotate: rotateButtonBoundsRef.current },
        deviceX,
        deviceY,
      ),
    [],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      // Handle middle-mouse panning
      if (isPanningRef.current) {
        const dpr = window.devicePixelRatio || 1;
        const dx = (e.clientX - panStartRef.current.mouseX) * dpr;
        const dy = (e.clientY - panStartRef.current.mouseY) * dpr;
        panRef.current = clampPan(panStartRef.current.panX + dx, panStartRef.current.panY + dy);
        return;
      }

      if (isEditMode) {
        const tile = screenToTile(e.clientX, e.clientY);
        if (tile) {
          editorState.ghostCol = tile.col;
          editorState.ghostRow = tile.row;

          // Drag-to-move: check if cursor moved to different tile
          if (editorState.dragUid) {
            // Alt is sampled every move, so it can be pressed or released
            // part-way through a drag and the ghost follows.
            editorState.dragDuplicate = e.altKey;
            if (
              !editorState.isDragMoving &&
              (tile.col !== editorState.dragStartCol || tile.row !== editorState.dragStartRow)
            ) {
              editorState.isDragMoving = true;
            }
          }

          // Paint on drag (paint-style tools only, not during furniture drag).
          // Carpet + Area paint join the drag set so a single click-drag stamps
          // every tile under the cursor — stroke-based undo (one undo per
          // click-drag) lives in useEditorActions for floor/wall/erase/carpet;
          // area paint stays per-tile.
          if (
            editorState.isDragging &&
            (editorState.activeTool === EditTool.TILE_PAINT ||
              editorState.activeTool === EditTool.WALL_PAINT ||
              editorState.activeTool === EditTool.ERASE ||
              editorState.activeTool === EditTool.CARPET_PAINT ||
              editorState.activeTool === EditTool.AREA_PAINT) &&
            !editorState.dragUid
          ) {
            onEditorTileAction(tile.col, tile.row);
          }
          // Right-click erase drag — also extends over carpets/areas so right-
          // drag wipes them just like floor/wall.
          if (
            isEraseDraggingRef.current &&
            (editorState.activeTool === EditTool.TILE_PAINT ||
              editorState.activeTool === EditTool.WALL_PAINT ||
              editorState.activeTool === EditTool.ERASE ||
              editorState.activeTool === EditTool.CARPET_PAINT ||
              editorState.activeTool === EditTool.AREA_PAINT)
          ) {
            const layout = officeState.getLayout();
            if (
              tile.col >= 0 &&
              tile.col < layout.cols &&
              tile.row >= 0 &&
              tile.row < layout.rows
            ) {
              onEditorEraseAction(tile.col, tile.row);
            }
          }
        } else {
          editorState.ghostCol = -1;
          editorState.ghostRow = -1;
        }

        // Cursor: show grab during drag, pointer over delete button, crosshair otherwise
        const canvas = canvasRef.current;
        if (canvas) {
          if (editorState.isDragMoving) {
            editorState.selectionButtonHover = null;
            canvas.style.cursor = dragMoveCursor(editorState);
          } else {
            const pos = screenToWorld(e.clientX, e.clientY);
            // The renderer lights the hovered button up.
            editorState.selectionButtonHover = pos
              ? selectionButtonAt(pos.deviceX, pos.deviceY)
              : null;
            if (editorState.selectionButtonHover) {
              canvas.style.cursor = 'pointer';
            } else if (
              (editorState.activeTool === EditTool.FURNITURE_PICK ||
                editorState.activeTool === EditTool.COLOR_PICK) &&
              tile
            ) {
              // Copy modes (type or colour): pointer over furniture, crosshair elsewhere
              const hit = furnitureAt(officeState.getLayout(), tile.col, tile.row);
              canvas.style.cursor = hit ? 'pointer' : 'crosshair';
            } else if (
              (editorState.activeTool === EditTool.SELECT ||
                (editorState.activeTool === EditTool.FURNITURE_PLACE &&
                  editorState.placing === null)) &&
              tile
            ) {
              // Check if hovering over furniture
              const hit = furnitureAt(officeState.getLayout(), tile.col, tile.row);
              canvas.style.cursor = hit ? 'grab' : 'crosshair';
            } else {
              canvas.style.cursor = 'crosshair';
            }
          }
        }
        return;
      }

      const pos = screenToWorld(e.clientX, e.clientY);
      if (!pos) return;
      const hitId = officeState.getCharacterAt(pos.worldX, pos.worldY);
      // Only run pet hit-test if no character was hit (avoids redundant work).
      const petId = hitId === null ? officeState.getPetAt(pos.worldX, pos.worldY) : null;
      const tile = screenToTile(e.clientX, e.clientY);
      officeState.hoveredTile = tile;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.cursor =
          onOpenScreen && screenMonitorAt(pos.deviceX, pos.deviceY) !== null
            ? 'zoom-in'
            : computeNormalModeCursor({
                hitId,
                petId,
                selectedAgentId: officeState.selectedAgentId,
                tile,
                getSeatAtTile: (col, row) => officeState.getSeatAtTile(col, row),
                getSeat: (seatId) => officeState.seats.get(seatId),
                isSeatFree: (seatId) =>
                  officeState.selectedAgentId !== null &&
                  officeState.isSeatFree(seatId, officeState.selectedAgentId),
                getCharacter: (id) => officeState.characters.get(id),
              });
      }
      officeState.hoveredAgentId = hitId;
    },
    [
      officeState,
      screenToWorld,
      screenToTile,
      isEditMode,
      editorState,
      onEditorTileAction,
      onEditorEraseAction,
      panRef,
      selectionButtonAt,
      clampPan,
    ],
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      unlockAudio();
      // Middle mouse button (button 1) starts panning
      if (e.button === 1) {
        e.preventDefault();
        // Break camera follow + greeter centering on manual pan
        officeState.breakCameraFollow();
        isPanningRef.current = true;
        panStartRef.current = {
          mouseX: e.clientX,
          mouseY: e.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
        };
        const canvas = canvasRef.current;
        if (canvas) canvas.style.cursor = 'grabbing';
        return;
      }

      // Right-click in edit mode for erasing
      if (e.button === 2 && isEditMode) {
        const tile = screenToTile(e.clientX, e.clientY);
        if (
          tile &&
          (editorState.activeTool === EditTool.TILE_PAINT ||
            editorState.activeTool === EditTool.WALL_PAINT ||
            editorState.activeTool === EditTool.ERASE ||
            editorState.activeTool === EditTool.CARPET_PAINT ||
            editorState.activeTool === EditTool.AREA_PAINT)
        ) {
          const layout = officeState.getLayout();
          if (tile.col >= 0 && tile.col < layout.cols && tile.row >= 0 && tile.row < layout.rows) {
            isEraseDraggingRef.current = true;
            onEditorEraseAction(tile.col, tile.row);
          }
        }
        return;
      }

      if (!isEditMode) return;

      // Rotate / delete buttons first. A press only sinks the button; it acts
      // on release over the same button (handleMouseUp), so sliding off cancels.
      const pos = screenToWorld(e.clientX, e.clientY);
      const button = pos ? selectionButtonAt(pos.deviceX, pos.deviceY) : null;
      if (button) {
        editorState.selectionButtonPressed = button;
        return;
      }

      const tile = screenToTile(e.clientX, e.clientY);

      // SELECT tool (or furniture tool with nothing selected): check for furniture hit to start drag
      const actAsSelect =
        editorState.activeTool === EditTool.SELECT ||
        (editorState.activeTool === EditTool.FURNITURE_PLACE && editorState.placing === null);
      if (actAsSelect && tile) {
        const hitFurniture = furnitureAt(officeState.getLayout(), tile.col, tile.row);
        if (hitFurniture) {
          // Start drag — record offset from furniture's top-left. Alt at press
          // time means "drag out a copy"; mousemove keeps it in sync after that.
          editorState.startDrag(
            hitFurniture.uid,
            tile.col,
            tile.row,
            tile.col - hitFurniture.col,
            tile.row - hitFurniture.row,
            e.altKey,
          );
          return;
        } else {
          // Clicked empty space — deselect
          editorState.clearSelection();
          onEditorSelectionChange();
        }
      }

      // Non-select tools: start paint drag
      editorState.isDragging = true;
      if (tile) {
        onEditorTileAction(tile.col, tile.row);
      }
    },
    [
      officeState,
      isEditMode,
      editorState,
      screenToTile,
      screenToWorld,
      onEditorTileAction,
      onEditorEraseAction,
      onEditorSelectionChange,
      selectionButtonAt,
      panRef,
    ],
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1) {
        isPanningRef.current = false;
        const canvas = canvasRef.current;
        if (canvas) canvas.style.cursor = isEditMode ? 'crosshair' : 'default';
        return;
      }
      if (e.button === 2) {
        isEraseDraggingRef.current = false;
        // Close the in-progress stroke so the next stroke starts a fresh undo
        // entry instead of bundling into this one.
        editorState.endStroke();
        return;
      }

      // A rotate / delete press ends: act if released over the same button.
      if (editorState.selectionButtonPressed) {
        const pressed = editorState.selectionButtonPressed;
        editorState.selectionButtonPressed = null;
        const pos = screenToWorld(e.clientX, e.clientY);
        if (pos && selectionButtonAt(pos.deviceX, pos.deviceY) === pressed) {
          if (pressed === 'rotate') onRotateSelected();
          else onDeleteSelected();
        }
        return;
      }

      // Handle drag-to-move completion
      if (editorState.dragUid) {
        if (editorState.isDragMoving) {
          onDrop(
            editorState.dragUid,
            editorState.ghostCol - editorState.dragOffsetCol,
            editorState.ghostRow - editorState.dragOffsetRow,
            { duplicate: editorState.dragDuplicate },
          );
        } else {
          // Click (no movement) — toggle selection. Selecting also collapses
          // the open tool tab, so the toolbar shows the item's own controls.
          if (editorState.selectedFurnitureUid === editorState.dragUid) {
            editorState.clearSelection();
          } else {
            editorState.selectPlacedFurniture(editorState.dragUid);
          }
        }
        editorState.clearDrag();
        onEditorSelectionChange();
        const canvas = canvasRef.current;
        if (canvas) canvas.style.cursor = 'crosshair';
        return;
      }

      editorState.isDragging = false;
      // Releasing the mouse ends the stroke, so the next click starts a fresh
      // undo entry — one click-drag collapses to a single undo.
      editorState.endStroke();
    },
    [
      editorState,
      isEditMode,
      onDrop,
      onEditorSelectionChange,
      onRotateSelected,
      onDeleteSelected,
      screenToWorld,
      selectionButtonAt,
    ],
  );

  /** Walk the viewer's own character to the clicked tile. False when there is
   *  no such character or the tile can't be reached. */
  const walkMeTo = useCallback(
    (clientX: number, clientY: number): boolean => {
      if (meId === null || !officeState.characters.has(meId)) return false;
      const tile = screenToTile(clientX, clientY);
      if (!tile) return false;
      // A chair: sit down there (your own, or a free one). A chair's sprite
      // reaches up over the tile above it, so a click there counts too.
      const seatId =
        officeState.getSeatAtTile(tile.col, tile.row) ??
        officeState.getSeatAtTile(tile.col, tile.row + 1);
      if (seatId) {
        if (officeState.characters.get(meId)?.seatId === seatId) {
          officeState.sendToSeat(meId);
          return true;
        }
        if (officeState.isSeatFree(seatId, meId)) {
          officeState.reassignSeat(meId, seatId);
          transport.send({ type: 'saveAgentSeats', seats: officeState.getPersistableSeats() });
          return true;
        }
      }
      return officeState.walkToTile(meId, tile.col, tile.row);
    },
    [meId, officeState, screenToTile],
  );

  // Shared by mouse click and touch tap — both resolve a viewport point to a
  // character / pet / seat interaction.
  const performTap = useCallback(
    (clientX: number, clientY: number) => {
      const pos = screenToWorld(clientX, clientY);
      if (!pos) return;

      // A live screen on a desk (or over a character): show it large.
      const screenId = onOpenScreen ? screenMonitorAt(pos.deviceX, pos.deviceY) : null;
      if (screenId !== null) {
        onOpenScreen?.(screenId);
        return;
      }

      const hitId = officeState.getCharacterAt(pos.worldX, pos.worldY);
      if (hitId !== null) {
        // Dismiss any active bubble on click
        officeState.dismissBubble(hitId);
        // Two-step (mobile): first tap selects + follows so the status label
        // shows; only a repeat tap on the same character opens its terminal.
        // Deselection is tapping empty floor, as ever.
        if (tapSelectsFirst) {
          if (officeState.selectedAgentId === hitId) {
            onClick(hitId);
          } else {
            officeState.selectedAgentId = hitId;
            officeState.cameraFollowId = hitId;
          }
          return;
        }
        // Toggle selection: click same agent deselects, different agent selects
        if (officeState.selectedAgentId === hitId) {
          officeState.selectedAgentId = null;
          officeState.cameraFollowId = null;
          panRef.current = homePan(officeState.getLayout(), zoom); // recenter the map
        } else {
          officeState.selectedAgentId = hitId;
          officeState.cameraFollowId = hitId;
        }
        onClick(hitId); // still focus terminal
        return;
      }

      // Pet hit: toggle the heart bubble.
      const petId = officeState.getPetAt(pos.worldX, pos.worldY);
      if (petId !== null) {
        const pet = officeState.pets.find((p) => p.id === petId);
        const on = !pet?.bubbleType;
        if (on) officeState.showPetBubble(petId);
        else officeState.dismissPetBubble(petId);
        // Shared office: everyone sees the heart.
        if (isBrowserRuntime) transport.send({ type: 'petHeart', id: petId, on });
        return;
      }

      // No agent hit — check seat click while agent is selected
      if (officeState.selectedAgentId !== null) {
        const selectedCh = officeState.characters.get(officeState.selectedAgentId);
        // Skip seat reassignment for sub-agents
        if (selectedCh && !selectedCh.isSubagent) {
          const tile = screenToTile(clientX, clientY);
          if (tile) {
            const seatId = officeState.getSeatAtTile(tile.col, tile.row);
            if (seatId) {
              const seat = officeState.seats.get(seatId);
              if (seat && selectedCh) {
                if (selectedCh.seatId === seatId) {
                  // Clicked own seat — send agent back to it
                  officeState.sendToSeat(officeState.selectedAgentId);
                  officeState.selectedAgentId = null;
                  officeState.cameraFollowId = null;
                  panRef.current = homePan(officeState.getLayout(), zoom);
                  return;
                } else if (officeState.isSeatFree(seatId, officeState.selectedAgentId)) {
                  // Clicked available seat — reassign
                  officeState.reassignSeat(officeState.selectedAgentId, seatId);
                  officeState.selectedAgentId = null;
                  officeState.cameraFollowId = null;
                  panRef.current = homePan(officeState.getLayout(), zoom);
                  transport.send({
                    type: 'saveAgentSeats',
                    seats: officeState.getPersistableSeats(),
                  });
                  return;
                }
              }
            }
          }
        }
        // Your own character selected: the click walks it there.
        if (officeState.selectedAgentId === meId && walkMeTo(clientX, clientY)) return;
        // Clicked empty space — deselect and recenter the map
        officeState.selectedAgentId = null;
        officeState.cameraFollowId = null;
        panRef.current = homePan(officeState.getLayout(), zoom);
        return;
      }

      // Nothing selected: a click on the floor walks your own character there.
      walkMeTo(clientX, clientY);
    },
    [
      officeState,
      onClick,
      screenToWorld,
      screenToTile,
      tapSelectsFirst,
      panRef,
      zoom,
      walkMeTo,
      onOpenScreen,
    ],
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isEditMode) return; // handled by mouseDown/mouseUp
      performTap(e.clientX, e.clientY);
    },
    [isEditMode, performTap],
  );

  const handleMouseLeave = useCallback(() => {
    isPanningRef.current = false;
    editorState.selectionButtonHover = null;
    editorState.selectionButtonPressed = null;
    isEraseDraggingRef.current = false;
    editorState.isDragging = false;
    editorState.endStroke();
    editorState.clearDrag();
    editorState.ghostCol = -1;
    editorState.ghostRow = -1;
    officeState.hoveredAgentId = null;
    officeState.hoveredTile = null;

    // Reset cursor in non-edit mode so pointer doesn't get stuck after hovering a pet.
    if (!isEditMode) {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.cursor = 'default';
      }
    }
  }, [officeState, editorState, isEditMode]);

  // Alt tapped or released with the mouse already down flips the in-flight drag
  // between move and copy without waiting for the next mouse move — the rAF
  // loop redraws the ghost from editorState every frame, so no re-render here.
  // The cursor flips with it: a stationary pointer gets no mouse move to do it.
  useEffect(() => {
    if (!isEditMode) return;
    const syncAlt = (e: KeyboardEvent) => {
      if (e.key !== 'Alt' || !editorState.dragUid) return;
      editorState.dragDuplicate = e.type === 'keydown';
      const canvas = canvasRef.current;
      if (canvas && editorState.isDragMoving) canvas.style.cursor = dragMoveCursor(editorState);
    };
    window.addEventListener('keydown', syncAlt);
    window.addEventListener('keyup', syncAlt);
    return () => {
      window.removeEventListener('keydown', syncAlt);
      window.removeEventListener('keyup', syncAlt);
    };
  }, [isEditMode, editorState]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (isEditMode) return;
      // Right-click to walk selected agent to tile
      if (officeState.selectedAgentId !== null) {
        const tile = screenToTile(e.clientX, e.clientY);
        if (tile) {
          officeState.walkToTile(officeState.selectedAgentId, tile.col, tile.row);
        }
      }
    },
    [isEditMode, officeState, screenToTile],
  );

  // Wheel: Ctrl+wheel to zoom, plain wheel/trackpad to pan
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Accumulate scroll delta, step zoom when threshold crossed
        zoomAccumulatorRef.current += e.deltaY;
        if (Math.abs(zoomAccumulatorRef.current) >= ZOOM_SCROLL_THRESHOLD) {
          const delta = zoomAccumulatorRef.current < 0 ? 1 : -1;
          zoomAccumulatorRef.current = 0;
          const newZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom + delta));
          if (newZoom !== zoom) {
            onZoomChange(newZoom);
          }
        }
      } else {
        // Pan via trackpad two-finger scroll or mouse wheel
        const dpr = window.devicePixelRatio || 1;
        officeState.breakCameraFollow();
        panRef.current = clampPan(
          panRef.current.x - e.deltaX * dpr,
          panRef.current.y - e.deltaY * dpr,
        );
      }
    },
    [zoom, onZoomChange, officeState, panRef, clampPan],
  );

  // Attach wheel listener with { passive: false } so preventDefault() works.
  // React's onWheel is passive by default in modern browsers.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // Touch: one-finger pan, two-finger pinch zoom, short tap = click.
  useCanvasTouchGestures({
    canvasRef,
    enabled: !isEditMode,
    zoom,
    onZoomChange,
    panRef,
    clampPan,
    onManualPan: () => officeState.breakCameraFollow(),
    onTap: performTap,
  });

  // Prevent default middle-click browser behavior (auto-scroll)
  const handleAuxClick = useCallback((e: React.MouseEvent) => {
    if (e.button === 1) e.preventDefault();
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-bg">
      <canvas
        ref={canvasRef}
        data-testid={OFFICE_CANVAS_TEST_ID}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onClick={handleClick}
        onAuxClick={handleAuxClick}
        onMouseLeave={handleMouseLeave}
        onContextMenu={handleContextMenu}
        className="block touch-none"
      />
    </div>
  );
}

/** The part of the layout with something on it (non-VOID tiles), in world
 *  px, plus one tile above for the walls' 3D faces. Layouts often keep empty
 *  rows and columns; fitting and centring on the whole grid shrank the office
 *  and pushed it off-centre. Cached per layout object. */
const boundsCache = new WeakMap<OfficeLayout, { x: number; y: number; w: number; h: number }>();
function contentBounds(layout: OfficeLayout): { x: number; y: number; w: number; h: number } {
  const hit = boundsCache.get(layout);
  if (hit) return hit;
  let minC = Infinity;
  let maxC = -Infinity;
  let minR = Infinity;
  let maxR = -Infinity;
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      if (layout.tiles[r * layout.cols + c] === TileType.VOID) continue;
      minC = Math.min(minC, c);
      maxC = Math.max(maxC, c);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
    }
  }
  const bounds =
    minC === Infinity
      ? { x: 0, y: 0, w: layout.cols * TILE_SIZE, h: layout.rows * TILE_SIZE }
      : {
          x: minC * TILE_SIZE,
          y: (minR - 1) * TILE_SIZE,
          w: (maxC - minC + 1) * TILE_SIZE,
          h: (maxR - minR + 2) * TILE_SIZE,
        };
  boundsCache.set(layout, bounds);
  return bounds;
}

/** The pan that puts the layout's content in the middle of the viewport. */
function homePan(layout: OfficeLayout, zoom: number): { x: number; y: number } {
  const b = contentBounds(layout);
  return {
    x: ((layout.cols * TILE_SIZE) / 2) * zoom - (b.x + b.w / 2) * zoom,
    y: ((layout.rows * TILE_SIZE) / 2) * zoom - (b.y + b.h / 2) * zoom,
  };
}

/** A camera pan along one axis: while the content fits the viewport it stays
 *  centred (the home pan); when it doesn't, the camera follows only until the
 *  content's edge meets the viewport's, so no empty space opens beside it. */
function clampFollowAxis(pan: number, home: number, contentSize: number, viewSize: number): number {
  const slack = Math.max(0, (contentSize - viewSize) / 2);
  return Math.max(home - slack, Math.min(home + slack, pan));
}
