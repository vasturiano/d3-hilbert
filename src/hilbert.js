export default function() {
  // Hilbert curve algo, from https://en.wikipedia.org/wiki/Hilbert_curve#Applications_and_mapping_algorithms
  const hilbert = (function() {
    //rotate/flip a quadrant appropriately
    function rot(n, xy, rx, ry) {
      if (ry == 0) {
        if (rx == 1) {
          xy[0] = (n - 1 - xy[0]);
          xy[1] = (n - 1 - xy[1]);
        }

        //Swap x and y
        xy.push(xy.shift());
      }
    }

    function rotBigInt(n, xy, rx, ry) {
      if (ry === 0n) {
        if (rx === 1n) {
          xy[0] = n - 1n - xy[0];
          xy[1] = n - 1n - xy[1];
        }

        const x = xy[0];
        xy[0] = xy[1];
        xy[1] = x;
      }
    }

    // Number-based bitwise operations are only safe through order 26. For higher use the bigint equivalent methods.
    // x,y: cell coordinates, n: sqrt of num cells (square side size)
    function point2Distance(x, y, n) {
      const xy = [x, y];
      let d = 0;
      let rx, ry;


      for (let s = n / 2; s >= 1; s /= 2) {
        rx = (xy[0] & s) > 0;
        ry = (xy[1] & s) > 0;
        d += s * s * ((3 * rx) ^ ry);
        rot(s, xy, rx, ry);
      }
      return d;
    }

    // d: distance, n: sqrt of num cells (square side size)
    function distance2Point(d, n) {
      const xy = [0, 0];
      let t = d;
      let rx, ry;

      for (let s = 1; s < n; s *= 2) {
        rx = 1 & (t / 2);
        ry = 1 & (t ^ rx);
        rot(s, xy, rx, ry);

        xy[0] += (s * rx);
        xy[1] += (s * ry);
        t /= 4;
      }
      return xy;
    }

    function point2DistanceBigInt(x, y, n) {
      const xy = [x, y];
      let d = 0n;

      for (let s = n / 2n; s >= 1n; s /= 2n) {
        const rx = (xy[0] & s) > 0n ? 1n : 0n;
        const ry = (xy[1] & s) > 0n ? 1n : 0n;
        d += s * s * ((3n * rx) ^ ry);
        rotBigInt(s, xy, rx, ry);
      }
      return d;
    }

    function distance2PointBigInt(d, n) {
      const xy = [0n, 0n];
      let t = d;

      for (let s = 1n; s < n; s *= 2n) {
        const rx = 1n & (t / 2n);
        const ry = 1n & (t ^ rx);
        rotBigInt(s, xy, rx, ry);

        xy[0] += s * rx;
        xy[1] += s * ry;
        t /= 4n;
      }
      return xy;
    }

    return {
      point2Distance: point2Distance,
      distance2Point: distance2Point,
      point2DistanceBigInt: point2DistanceBigInt,
      distance2PointBigInt: distance2PointBigInt
    };
  })();

  const hilbertLayout = {};
  let canvasWidth = 1;
  let order = 4;
  let simplifyCurves = true;

  hilbertLayout.canvasWidth = function(_) {
    if (!arguments.length) return canvasWidth;
    canvasWidth = +_;
    return hilbertLayout;
  };

  // Orders above 26 use BigInt distances; returned cell coordinates become BigInts above order 53.
  // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER
  hilbertLayout.order = function(_) {
    if (!arguments.length) return order;
    order = +_;
    return hilbertLayout;
  };

  hilbertLayout.simplifyCurves = function(_) {
    if (!arguments.length) return simplifyCurves;
    simplifyCurves = _;
    return hilbertLayout;
  };

  hilbertLayout.layout = function(range) {
    const d = getHilbertPath(range.start, range.length, order, canvasWidth, simplifyCurves);

    range.cellWidth = d.cellWidth;
    range.startCell = d.startCell;
    range.pathVertices = d.pathVertices;

    return hilbertLayout;
  };

  hilbertLayout.getValAtXY = function(x, y) {
    if (order > 26 || typeof x === 'bigint' || typeof y === 'bigint') {
      validateBigIntOrder(order);
      const n = 1n << BigInt(order);
      const xy = [x, y].map(function(coord) {
        if (typeof coord === 'bigint') {
          if (!Number.isInteger(canvasWidth) || canvasWidth <= 0) {
            throw new TypeError('BigInt coordinates require a positive integer canvasWidth.');
          }

          const numerator = coord * n;
          const denominator = BigInt(canvasWidth);
          let cell = numerator / denominator;
          if (numerator < 0n && numerator % denominator) cell -= 1n;
          return cell;
        }

        const cell = Math.floor(Number(coord) * Math.pow(2, order) / canvasWidth);
        if (!Number.isFinite(cell)) {
          throw new TypeError('Number coordinates must map to a finite cell coordinate.');
        }
        return BigInt(cell);
      });
      return hilbert.point2DistanceBigInt(xy[0], xy[1], n);
    }

    const n = Math.pow(2, order);
    const xy = [x, y].map(function(coord) {
      return Math.floor(coord * n / canvasWidth);
    });
    return hilbert.point2Distance(xy[0], xy[1], n);
  };

  hilbertLayout.getXyAtVal = function (val) {
    if (order > 26 || typeof val === 'bigint') {
      validateBigIntOrder(order);
      const distance = toBigInt(val, 'value');
      const maxPos = 1n << BigInt(2 * order);
      if (distance > maxPos || distance < 0n) {
        console.error('Value is outside hilbert space boundaries.');
        return null;
      }

      const xy = hilbert.distance2PointBigInt(distance, 1n << BigInt(order));
      return order <= 53 ? xy.map(Number) : xy;
    }

    if (val > Math.pow(4, order) || val < 0) {
      console.error('Value is outside hilbert space boundaries.');
      return null;
    } else {
      return hilbert.distance2Point(val, Math.pow(2, order));
    }
  };

  return hilbertLayout;

  //

  function getHilbertPath(start, length, order, sideSize, simplifyCurves) {
    if (order > 26 || typeof start === 'bigint' || typeof length === 'bigint') {
      return getBigIntHilbertPath(start, length, order, sideSize, simplifyCurves);
    }

    if (simplifyCurves) {
      // Adjust resolution
      while (!Number.isInteger(start) || !Number.isInteger(length)) {
        start *= 4;
        length *= 4;
        order += 1;
      }

      // resolution simplification
      while (!(start % 4) && !(length % 4) && order > 0) {
        start /= 4;
        length /= 4;
        order -= 1;
      }
    }

    // prevent overflow
    const maxPos = Math.pow(4, order);
    start = Math.min(start, maxPos);
    length = Math.min(length, maxPos - start);

    // nSide is on a binary boundary 2^0, 2^1, 2^2, ...
    const nSide = Math.pow(2, order);
    const cellWidth = sideSize / nSide;

    const startCell = hilbert.distance2Point(start, nSide);
    const vertices = [];
    let prevPnt = startCell;

    for (let i = 1; i < length; i++) {
      const pnt = hilbert.distance2Point(start + i, nSide);

      vertices.push(
        pnt[0]>prevPnt[0]
          ? 'R'
          : (pnt[0]<prevPnt[0]
            ? 'L'
            : (pnt[1]>prevPnt[1]
              ? 'D'
              : 'U'
            )
          )
      );

      prevPnt = pnt;
    }

    return {
      cellWidth: cellWidth,
      startCell: startCell,
      pathVertices: vertices
    };
  }

  function getBigIntHilbertPath(start, length, order, sideSize, simplifyCurves) {
    validateBigIntOrder(order);
    validateRangeValue(start, 'start');
    validateRangeValue(length, 'length');

    if (simplifyCurves) {
      while (!isInteger(start) || !isInteger(length)) {
        start = multiplyByFour(start);
        length = multiplyByFour(length);
        if ((typeof start !== 'bigint' && !Number.isFinite(start)) ||
            (typeof length !== 'bigint' && !Number.isFinite(length))) {
          throw new TypeError('Range values cannot be represented as integers.');
        }
        order += 1;
      }

      while (isDivisibleByFour(start) && isDivisibleByFour(length) && order > 0) {
        start = divideByFour(start);
        length = divideByFour(length);
        order -= 1;
      }
    }

    validateBigIntOrder(order);
    start = toBigInt(start, 'start');
    length = toBigInt(length, 'length');

    const maxPos = 1n << BigInt(2 * order);
    if (start > maxPos) start = maxPos;
    const remaining = maxPos - start;
    if (length > remaining) length = remaining;

    const nSide = 1n << BigInt(order);
    const cellWidth = sideSize / Math.pow(2, order);
    const toOutputPoint = function(point) {
      return order <= 53 ? point.map(Number) : point;
    };
    const startCell = toOutputPoint(hilbert.distance2PointBigInt(start, nSide));
    const vertices = [];
    let prevPnt = hilbert.distance2PointBigInt(start, nSide);

    for (let i = 1n; i < length; i++) {
      const pnt = hilbert.distance2PointBigInt(start + i, nSide);
      vertices.push(
        pnt[0] > prevPnt[0]
          ? 'R'
          : (pnt[0] < prevPnt[0]
            ? 'L'
            : (pnt[1] > prevPnt[1]
              ? 'D'
              : 'U'
            )
          )
      );

      prevPnt = pnt;
    }

    return {
      cellWidth: cellWidth,
      startCell: startCell,
      pathVertices: vertices
    };
  }

  function validateBigIntOrder(order) {
    if (!Number.isSafeInteger(order) || order < 0) {
      throw new RangeError('BigInt Hilbert operations require a non-negative integer order.');
    }
  }

  function validateRangeValue(value, name) {
    if (typeof value === 'bigint') return;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError(name + ' must be a finite Number or BigInt.');
    }
    if (Number.isInteger(value) && !Number.isSafeInteger(value)) {
      throw new TypeError(name + ' must be a safe integer when provided as a Number.');
    }
  }

  function toBigInt(value, name) {
    if (typeof value === 'bigint') return value;
    if (!Number.isSafeInteger(value)) {
      throw new TypeError(name + ' must be a safe integer when provided as a Number.');
    }
    return BigInt(value);
  }

  function isInteger(value) {
    return typeof value === 'bigint' || Number.isInteger(value);
  }

  function multiplyByFour(value) {
    return typeof value === 'bigint' ? value * 4n : value * 4;
  }

  function isDivisibleByFour(value) {
    return typeof value === 'bigint' ? value % 4n === 0n : value % 4 === 0;
  }

  function divideByFour(value) {
    return typeof value === 'bigint' ? value / 4n : value / 4;
  }
}
