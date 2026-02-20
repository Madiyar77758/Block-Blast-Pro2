import React from 'react';
import { Shape } from '../types';

interface ShapeRendererProps {
  shape: Shape;
  size?: number; // Size of each block in pixels (approx)
  className?: string;
  isGhost?: boolean;
}

export const ShapeRenderer: React.FC<ShapeRendererProps> = ({ shape, size = 20, className = '', isGhost = false }) => {
  if (!shape) return null;

  return (
    <div
      className={`grid gap-[2px] ${className}`}
      style={{
        gridTemplateColumns: `repeat(${shape.matrix[0].length}, max-content)`,
        pointerEvents: 'none', // Inner shapes shouldn't capture events
      }}
    >
      {shape.matrix.map((row, r) =>
        row.map((cell, c) => (
          <div
            key={`${r}-${c}`}
            className={`
              ${cell ? (isGhost ? 'bg-white/30' : shape.color) : 'bg-transparent'}
              ${cell && !isGhost ? 'rounded-md' : 'rounded-sm'}
            `}
            style={{
              width: size,
              height: size,
              opacity: cell ? (isGhost ? 0.5 : 1) : 0,
            }}
          />
        ))
      )}
    </div>
  );
};
