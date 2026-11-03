import assert from 'assert';
import hilbert from '../src/hilbert.js';

const layout = hilbert();

assert.strictEqual(layout.order(), 4);
assert.strictEqual(layout.canvasWidth(), 1);
assert.strictEqual(layout.simplifyCurves(), true);

const independentLayout = hilbert();
assert.strictEqual(layout.order(2).canvasWidth(8).simplifyCurves(false), layout);
assert.strictEqual(independentLayout.order(), 4);
assert.strictEqual(independentLayout.canvasWidth(), 1);
assert.strictEqual(independentLayout.simplifyCurves(), true);
layout.order(4).canvasWidth(1).simplifyCurves(true);

for (let order = 0; order <= 5; order++) {
  const side = 2 ** order;
  layout.order(order).canvasWidth(side);

  for (let distance = 0; distance < 4 ** order; distance++) {
    const point = layout.getXyAtVal(distance);
    assert.equal(layout.getValAtXY(point[0], point[1]), distance);
    assert.deepEqual(layout.getXyAtVal(BigInt(distance)), point);
    assert.equal(layout.getValAtXY(BigInt(point[0]), BigInt(point[1])), BigInt(distance));
  }
}

layout.order(1).canvasWidth(2);
assert.deepEqual([0, 1, 2, 3].map(value => layout.getXyAtVal(value)), [
  [0, 0], [0, 1], [1, 1], [1, 0]
]);

for (const order of [27, 53, 54, 80]) {
  const side = 1n << BigInt(order);
  const maxDistance = (1n << BigInt(2 * order)) - 1n;
  layout.order(order);

  assert.deepEqual(layout.getXyAtVal(0n), order > 53 ? [0n, 0n] : [0, 0]);
  assert.deepEqual(layout.getXyAtVal(1n), order > 53
    ? (order % 2 ? [0n, 1n] : [1n, 0n])
    : (order % 2 ? [0, 1] : [1, 0]));
  assert.deepEqual(layout.getXyAtVal(maxDistance), order > 53
    ? [side - 1n, 0n]
    : [Number(side - 1n), 0]);
}

layout.order(54).canvasWidth(Number(1n << 54n));
const largeX = (1n << 54n) - 123n;
const largeY = (1n << 54n) - 456n;
const largeDistance = layout.getValAtXY(largeX, largeY);
assert.equal(typeof largeDistance, 'bigint');
assert.deepEqual(layout.getXyAtVal(largeDistance), [largeX, largeY]);

layout.order(27).canvasWidth(Number(1n << 27n));
assert.equal(layout.getValAtXY(123, 456), layout.getValAtXY(123n, 456n));

layout.order(27).canvasWidth(Number(1n << 27n)).simplifyCurves(false);
const maxDistance27 = 1n << 54n;
const clipped = { start: maxDistance27 - 2n, length: 10 };
layout.layout(clipped);
assert.deepEqual(clipped.startCell, layout.getXyAtVal(maxDistance27 - 2n));
assert.equal(clipped.pathVertices.length, 1);

const mixedRange = { start: 5, length: 4n };
layout.layout(mixedRange);
assert.deepEqual(mixedRange.startCell, layout.getXyAtVal(5n));
assert.equal(mixedRange.pathVertices.length, 3);

layout.order(27).canvasWidth(Number(1n << 27n)).simplifyCurves(true);
const simplified = { start: 4n ** 25n, length: 4n ** 25n };
layout.layout(simplified);
assert.deepEqual(simplified.startCell, [1, 0]);
assert.equal(simplified.cellWidth, Number(1n << 27n) / 4);
assert.deepEqual(simplified.pathVertices, []);

const fractionalRange = { start: 1.5, length: 0.25 };
layout.layout(fractionalRange);
layout.order(28);
assert.deepEqual(fractionalRange.startCell, layout.getXyAtVal(6n));
assert.deepEqual(fractionalRange.pathVertices, []);

layout.order(27);
const mixedFractionalRange = { start: 2n, length: 0.25 };
layout.layout(mixedFractionalRange);
layout.order(28);
assert.deepEqual(mixedFractionalRange.startCell, layout.getXyAtVal(8n));
assert.deepEqual(mixedFractionalRange.pathVertices, []);

layout.order(54).canvasWidth(Number(1n << 54n)).simplifyCurves(false);
const highOrderRange = { start: (1n << 108n) - 3n, length: 2n };
layout.layout(highOrderRange);
assert.deepEqual(highOrderRange.startCell, layout.getXyAtVal((1n << 108n) - 3n));
assert.equal(typeof highOrderRange.startCell[0], 'bigint');
assert.equal(highOrderRange.pathVertices.length, 1);

assert.throws(() => layout.layout({ start: Number.MAX_SAFE_INTEGER + 1, length: 1 }), TypeError);
assert.throws(() => layout.getXyAtVal(Number.MAX_SAFE_INTEGER + 1), TypeError);

layout.order(27).canvasWidth(10.5);
assert.throws(() => layout.getValAtXY(1n, 1n), TypeError);

layout.order(2).canvasWidth(4).simplifyCurves(false);
const order2Points = [
  [0, 0], [1, 0], [1, 1], [0, 1],
  [0, 2], [0, 3], [1, 3], [1, 2],
  [2, 2], [2, 3], [3, 3], [3, 2],
  [3, 1], [2, 1], [2, 0], [3, 0]
];
assert.deepStrictEqual(order2Points.map((_, distance) => layout.getXyAtVal(distance)), order2Points);

const completeOrder2 = { start: 0, length: 16 };
assert.strictEqual(layout.layout(completeOrder2), layout);
assert.strictEqual(completeOrder2.cellWidth, 1);
assert.deepStrictEqual(completeOrder2.startCell, [0, 0]);
assert.deepStrictEqual(completeOrder2.pathVertices, [
  'R', 'D', 'L', 'D', 'D', 'R', 'U', 'R', 'D', 'R', 'U', 'U', 'L', 'U', 'R'
]);

for (let order = 0; order <= 4; order++) {
  layout.order(order).canvasWidth(2 ** order).simplifyCurves(false);
  const count = 4 ** order;
  const range = { start: 0, length: count };
  layout.layout(range);
  assert.strictEqual(range.pathVertices.length, Math.max(0, count - 1));

  for (let distance = 1; distance < count; distance++) {
    const previous = layout.getXyAtVal(distance - 1);
    const next = layout.getXyAtVal(distance);
    const dx = next[0] - previous[0];
    const dy = next[1] - previous[1];
    assert.strictEqual(Math.abs(dx) + Math.abs(dy), 1, `order ${order}, distance ${distance}`);
    const direction = dx > 0 ? 'R' : dx < 0 ? 'L' : dy > 0 ? 'D' : 'U';
    assert.strictEqual(range.pathVertices[distance - 1], direction, `order ${order}, distance ${distance}`);
  }
}

layout.order(2).canvasWidth(8).simplifyCurves(false);
assert.strictEqual(layout.getValAtXY(1.99, 0), 0);
assert.strictEqual(layout.getValAtXY(2, 0), 1);
assert.deepStrictEqual(layout.getXyAtVal(1), [1, 0]);
assert.strictEqual(layout.getValAtXY(2n, 0n), 1n);

const zeroRange = { start: 6, length: 0 };
layout.layout(zeroRange);
assert.deepStrictEqual(zeroRange.startCell, layout.getXyAtVal(6));
assert.deepStrictEqual(zeroRange.pathVertices, []);

const singleCellRange = { start: 5, length: 1 };
layout.layout(singleCellRange);
assert.deepStrictEqual(singleCellRange.startCell, layout.getXyAtVal(5));
assert.deepStrictEqual(singleCellRange.pathVertices, []);

const clippedRange = { start: 14, length: 8 };
layout.layout(clippedRange);
assert.deepStrictEqual(clippedRange.startCell, [2, 0]);
assert.deepStrictEqual(clippedRange.pathVertices, ['R']);

layout.order(3).canvasWidth(16).simplifyCurves(true);
const simplifiedRange = { start: 4, length: 4, metadata: 'preserved' };
layout.layout(simplifiedRange);
assert.strictEqual(simplifiedRange.cellWidth, 4);
assert.deepStrictEqual(simplifiedRange.startCell, [1, 0]);
assert.deepStrictEqual(simplifiedRange.pathVertices, []);
assert.strictEqual(simplifiedRange.start, 4);
assert.strictEqual(simplifiedRange.length, 4);
assert.strictEqual(simplifiedRange.metadata, 'preserved');

layout.order(2).canvasWidth(4).simplifyCurves(true);
const fractionalNumberRange = { start: 0.5, length: 0.25 };
layout.layout(fractionalNumberRange);
assert.strictEqual(fractionalNumberRange.cellWidth, 0.5);
assert.deepStrictEqual(fractionalNumberRange.startCell, layout.order(3).getXyAtVal(2));
assert.deepStrictEqual(fractionalNumberRange.pathVertices, []);

for (const order of [26, 27, 53, 54]) {
  const side = 1n << BigInt(order);
  const x = 12345n;
  const y = 67890n;
  layout.order(order).canvasWidth(Number(side));

  const distanceFromBigIntCoordinates = layout.getValAtXY(x, y);
  assert.strictEqual(typeof distanceFromBigIntCoordinates, 'bigint');
  const point = layout.getXyAtVal(distanceFromBigIntCoordinates);
  assert.deepStrictEqual(point, order <= 53 ? [Number(x), Number(y)] : [x, y]);

  const distanceFromNumberCoordinates = layout.getValAtXY(Number(x), Number(y));
  assert.strictEqual(typeof distanceFromNumberCoordinates, order <= 26 ? 'number' : 'bigint');
  assert.strictEqual(BigInt(distanceFromNumberCoordinates), distanceFromBigIntCoordinates);
}

const originalConsoleError = console.error;
const outOfRangeErrors = [];
console.error = (...args) => outOfRangeErrors.push(args);
try {
  layout.order(2);
  assert.strictEqual(layout.getXyAtVal(-1), null);
  assert.strictEqual(layout.getXyAtVal(17), null);
  layout.order(27);
  assert.strictEqual(layout.getXyAtVal(-1n), null);
  assert.strictEqual(layout.getXyAtVal((1n << 54n) + 1n), null);
} finally {
  console.error = originalConsoleError;
}
assert.strictEqual(outOfRangeErrors.length, 4);

layout.order(27).canvasWidth(1).simplifyCurves(false);
assert.throws(() => layout.getXyAtVal(1.5), TypeError);
assert.throws(() => layout.getValAtXY(Infinity, 0), TypeError);
assert.throws(() => layout.layout({ start: Infinity, length: 1 }), TypeError);
assert.throws(() => layout.layout({ start: 1.5, length: 1 }), TypeError);
layout.order(27.5);
assert.throws(() => layout.getXyAtVal(0n), RangeError);
layout.order(27).canvasWidth(0);
assert.throws(() => layout.getValAtXY(1, 1), TypeError);

console.log('Hilbert tests passed.');