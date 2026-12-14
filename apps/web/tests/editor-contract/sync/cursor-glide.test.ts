import { describe, expect, test } from "bun:test";
import { CursorGlide } from "../../../src/platform/collaboration/cursor-glide";

const origin = { x: 0, y: 0 };
const frame = 1 / 60;

describe("collaborator cursor motion", () => {
  test("a reversal eases in, points along the arc, then rests at the layer", () => {
    const cursor = new CursorGlide(origin);
    const target = { x: 300, y: 0 };
    cursor.move(target, 1, "agent");
    cursor.advance(2, 1, "agent");
    const initialAngle = cursor.angle;
    cursor.move(origin, 1, "agent");
    cursor.advance(frame, 1, "agent");
    expect(Math.abs(cursor.angle - initialAngle)).toBeLessThan(3);
    let curved = false;
    const alignments: number[] = [];
    for (let i = 0; i < 100; i++) {
      const { angle, point } = cursor;
      cursor.advance(frame, 1, "agent");
      expect(Math.abs(cursor.angle - angle)).toBeLessThan(15);
      const dx = cursor.point.x - point.x;
      const dy = cursor.point.y - point.y;
      if (Math.abs(cursor.point.y) > 10) curved = true;
      if (Math.hypot(dx, dy) > 8) {
        const direction = (cursor.angle * Math.PI) / 180;
        alignments.push(
          (Math.sin(direction) * dx - Math.cos(direction) * dy) /
            Math.hypot(dx, dy)
        );
      }
    }
    expect(curved).toBe(true);
    expect(alignments.length).toBeGreaterThan(0);
    expect(Math.min(...alignments)).toBeGreaterThan(0.98);
    expect(cursor.point).toEqual(origin);
    expect(cursor.advance(frame, 1, "agent")).toBe(false);
  });

  test("successive layer updates redirect the current glide without teleporting", () => {
    const cursor = new CursorGlide(origin);
    const final = { x: -500, y: 800 };
    for (const target of [{ x: 1200, y: 0 }, { x: 600, y: 800 }, final]) {
      const point = cursor.point;
      cursor.move(target, 0.25, "agent");
      expect(cursor.point).toEqual(point);
      cursor.advance(0.25, 0.25, "agent");
      expect(cursor.point).not.toEqual(point);
      expect(cursor.point).not.toEqual(target);
    }
    expect(cursor.advance(2, 0.25, "agent")).toBe(false);
    expect(cursor.point).toEqual(final);
  });

  test("people keep up with consecutive pointer packets and settle promptly", () => {
    const cursor = new CursorGlide(origin);
    for (let i = 1; i <= 30; i++) {
      cursor.move({ x: 5 * i, y: 0 }, 1, "person");
      cursor.advance(frame, 1, "person");
    }
    expect(cursor.point.x).toBeGreaterThan(125);
    expect(cursor.point.x).toBeLessThan(150);
    cursor.advance(0.08, 1, "person");
    expect(cursor.point).toEqual({ x: 150, y: 0 });
    expect(cursor.angle).toBeCloseTo(90, 1);
  });
});
