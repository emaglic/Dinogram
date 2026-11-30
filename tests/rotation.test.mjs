import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionPoint, normalizeRotation, resizeCursor, resizeRotatedBounds, rotateVector, rotationDelta, snapRotation } from '../src/utils/rotation.ts';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} should equal ${expected}`);
const opposite = (bounds, corner) => {
  const offset = rotateVector({ x: (corner.endsWith('left') ? 1 : -1) * bounds.width / 2, y: (corner.startsWith('top') ? 1 : -1) * bounds.height / 2 }, bounds.rotation);
  return { x: bounds.position.x + bounds.width / 2 + offset.x, y: bounds.position.y + bounds.height / 2 + offset.y };
};

test('rotation wraps smoothly across zero and snaps to absolute 15-degree increments', () => {
  assert.equal(rotationDelta(179, -179), 2);
  assert.equal(rotationDelta(-179, 179), -2);
  assert.equal(normalizeRotation(-450), 270);
  assert.equal(normalizeRotation(720), 0);
  assert.equal(snapRotation(37, true), 30);
  assert.equal(snapRotation(44, true), 45);
  assert.equal(snapRotation(359, true), 0);
  assert.equal(snapRotation(37.25, false), 37.25);
});

test('connection anchors and normals follow the rotated element', () => {
  const right = connectionPoint(200, 100, 90, 'right');
  near(right.x, 100); near(right.y, 150); assert.equal(right.direction, 'bottom');
  const top = connectionPoint(200, 100, 90, 'top');
  near(top.x, 150); near(top.y, 50); assert.equal(top.direction, 'right');
  const left = connectionPoint(200, 100, 180, 'left');
  near(left.x, 200); near(left.y, 50); assert.equal(left.direction, 'right');
});

test('resize cursor follows the screen direction of a rotated corner', () => {
  assert.equal(resizeCursor(0, 'top-left'), 'nwse-resize');
  assert.equal(resizeCursor(0, 'top-right'), 'nesw-resize');
  assert.equal(resizeCursor(45, 'bottom-right'), 'ns-resize');
  assert.equal(resizeCursor(90, 'bottom-right'), 'nesw-resize');
});

for (const angle of [-90, 0, 37, 90, 180, 270]) {
  for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
    test(`resizing ${corner} at ${angle} degrees keeps opposite corner fixed, including minimum clamps`, () => {
      const start = { position: { x: 50, y: 80 }, width: 200, height: 120, rotation: angle };
      const anchor = opposite(start, corner);
      const grown = resizeRotatedBounds(start, corner, rotateVector({ x: 50, y: 35 }, angle), 40, 30);
      const fixed = opposite(grown, corner); near(fixed.x, anchor.x); near(fixed.y, anchor.y);
      const sx = corner.endsWith('left') ? -1 : 1, sy = corner.startsWith('top') ? -1 : 1;
      const shrunk = resizeRotatedBounds(start, corner, rotateVector({ x: -sx * 500, y: -sy * 500 }, angle), 40, 30);
      assert.equal(shrunk.width, 40); assert.equal(shrunk.height, 30);
      const clamped = opposite(shrunk, corner); near(clamped.x, anchor.x); near(clamped.y, anchor.y);
    });
  }
}
