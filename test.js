import test from 'node:test';
import assert from 'node:assert/strict';
import {clipPolyline, clipPolygon} from './index.js';

test('clips line', () => {
    const result = clipPolyline([
        [-10, 10], [10, 10], [10, -10], [20, -10], [20, 10], [40, 10],
        [40, 20], [20, 20], [20, 40], [10, 40], [10, 20], [5, 20], [-10, 20]
    ], [0, 0, 30, 30]);

    assert.deepEqual(result, [
        [[0, 10], [10, 10], [10, 0]],
        [[20, 0], [20, 10], [30, 10]],
        [[30, 20], [20, 20], [20, 30]],
        [[10, 30], [10, 20], [5, 20], [0, 20]]
    ]);
});

test('clips line crossing through many times', () => {
    const result = clipPolyline([[10, -10], [10, 30], [20, 30], [20, -10]], [0, 0, 20, 20]);

    assert.deepEqual(result, [
        [[10, 0], [10, 20]],
        [[20, 20], [20, 0]]
    ]);
});

test('clips polygon', () => {
    const result = clipPolygon([
        [-10, 10], [0, 10], [10, 10], [10, 5], [10, -5], [10, -10], [20, -10],
        [20, 10], [40, 10], [40, 20], [20, 20], [20, 40], [10, 40], [10, 20], [5, 20], [-10, 20]
    ], [0, 0, 30, 30]);

    assert.deepEqual(result, [[0, 10], [0, 10], [10, 10], [10, 5], [10, 0], [20, 0], [20, 10], [30, 10],
        [30, 20], [20, 20], [20, 30], [10, 30], [10, 20], [5, 20], [0, 20]]);
});

test('appends result if passed third argument', () => {
    const arr = [];
    const result = clipPolyline([[-10, 10], [30, 10]], [0, 0, 20, 20], arr);

    assert.deepEqual(result, [[[0, 10], [20, 10]]]);
    assert.equal(result, arr);
});

test('clips floating point lines', () => {
    const line = [
        [-86.66015624999999, 42.22851735620852], [-81.474609375, 38.51378825951165], [-85.517578125, 37.125286284966776],
        [-85.8251953125, 38.95940879245423], [-90.087890625, 39.53793974517628], [-91.93359375, 42.32606244456202],
        [-86.66015624999999, 42.22851735620852]];

    const bbox = [-91.93359375, 42.29356419217009, -91.7578125, 42.42345651793831];

    const result = clipPolyline(line, bbox);

    assert.deepEqual(result, [[
        [-91.91208030440808, 42.29356419217009],
        [-91.93359375, 42.32606244456202],
        [-91.7578125, 42.3228109416169]
    ]]);
});

test('preserves line if no protrusions exist', () => {
    const result = clipPolyline([[1, 1], [2, 2], [3, 3]], [0, 0, 30, 30]);

    assert.deepEqual(result, [[[1, 1], [2, 2], [3, 3]]]);
});

test('clips without leaving empty parts', () => {
    const result = clipPolyline([[40, 40], [50, 50]], [0, 0, 30, 30]);

    assert.deepEqual(result, []);
});

test('still works when polygon never crosses bbox', () => {
    const result = clipPolygon([[3, 3], [5, 3], [5, 5], [3, 5], [3, 3]], [0, 0, 2, 2]);

    assert.deepEqual(result, []);
});

const stage = [0, 0, 12, 8]; // 台口窗：左0 右12 下0 上8，面积 12×8=96

test('light pipe is cut into two disjoint pieces inside the window', () => {
    // 甲乙丙丁戊己庚
    const pipe = [[-3, 2], [6, 4], [6, 10], [18, 10], [18, -2], [4, -2], [4, 3]];

    const result = clipPolyline(pipe, stage);

    assert.deepEqual(result, [
        [[0, 2.6666666666666665], [6, 4], [6, 8]], // 第一截：进窗高度不是2
        [[4, 0], [4, 3]]                             // 第二截：直的，竖向长度3
    ]);
});

test('only the 丁戊己 part leaves no points inside the window', () => {
    assert.deepEqual(clipPolyline([[18, 10], [18, -2], [4, -2]], stage), []);
});

test('triangle cloth clips to a six-corner face of area 62.2', () => {
    // 丑(-2,2) 寅(14,2) 卯(6,12)，原面积 16×10/2=80
    const result = clipPolygon([[-2, 2], [14, 2], [6, 12]], stage);

    assert.deepEqual(result, [
        [2.8, 8], [0, 4.5], [0, 2], [12, 2], [12, 4.5], [9.2, 8]
    ]);

    assert.equal(Math.abs(polygonArea(result) - 62.2) < 1e-9, true);
});

test('same three corners as a closed polyline split into three segments', () => {
    // 同样三个角连成折线，再把丑补回末尾
    const result = clipPolyline([[-2, 2], [14, 2], [6, 12], [-2, 2]], stage);

    assert.deepEqual(result, [
        [[0, 2], [12, 2]],     // 第一段：整条底边都在窗里
        [[12, 4.5], [9.2, 8]], // 第二段
        [[2.8, 8], [0, 4.5]]   // 第三段
    ]);
});

test('short pipe touching the right edge stays whole with its order kept', () => {
    const result = clipPolyline([[12, 2], [12, 6], [0, 6]], stage);

    assert.deepEqual(result, [[[12, 2], [12, 6], [0, 6]]]);
});

function polygonArea(points) {
    let twice = 0;
    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        twice += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(twice) / 2;
}
