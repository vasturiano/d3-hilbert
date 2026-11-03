export type NumericValue = number | bigint;

export type CellPoint = [number, number] | [bigint, bigint];

export type PathDirection = 'U' | 'D' | 'L' | 'R';

export interface HilbertRange {
  start: NumericValue;
  length: NumericValue;
  cellWidth?: number;
  startCell?: CellPoint;
  pathVertices?: PathDirection[];
}

export interface HilbertLayout {
  canvasWidth(): number;
  canvasWidth(width: number): this;

  order(): number;
  order(order: number): this;

  simplifyCurves(): boolean;
  simplifyCurves(simplify: boolean): this;

  layout(range: HilbertRange): this;
  getValAtXY(x: bigint, y: NumericValue): bigint;
  getValAtXY(x: number, y: bigint): bigint;
  getValAtXY(x: number, y: number): NumericValue;
  getXyAtVal(value: NumericValue): CellPoint | null;
}

export declare function hilbert(): HilbertLayout;

export default hilbert;