import React from 'react';

export type CellValue = string | null; // Stores the color hex or class, or null if empty
export type GridType = CellValue[][];

export interface Position {
  r: number;
  c: number;
}

export interface Shape {
  id: string;
  matrix: number[][]; // 1 for block, 0 for empty
  color: string;
}

export interface DraggableShapeProps {
  shape: Shape;
  index: number;
  onDragStart: (index: number, e: React.PointerEvent | React.TouchEvent) => void;
  disabled: boolean;
}