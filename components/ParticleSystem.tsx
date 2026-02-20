import React, { useRef, useImperativeHandle, forwardRef, useEffect } from 'react';

// --- Types ---
interface Particle {
  type: 'debris' | 'star'; // Added 'star'
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  decay: number;
  rotation: number;
  rotationSpeed: number;
}

interface Beam {
  type: 'beam';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  life: number;
  maxLife: number;
  vertical: boolean;
}

interface Ripple {
  type: 'ripple';
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  lineWidth: number;
}

export interface ParticleSystemHandle {
  explode: (x: number, y: number, color: string, amount?: number) => void;
  triggerBeam: (x: number, y: number, length: number, thickness: number, color: string, isVertical: boolean) => void;
  triggerRipple: (x: number, y: number, color: string) => void;
}

interface Props {
  width: number;
  height: number;
}

export const ParticleSystem = forwardRef<ParticleSystemHandle, Props>(({ width, height }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<(Particle | Beam | Ripple)[]>([]);
  const animationFrameRef = useRef<number>(0);

  useImperativeHandle(ref, () => ({
    explode: (x, y, color, amount = 16) => { // Increased amount
      // Debris & Stars
      for (let i = 0; i < amount; i++) {
        const isStar = Math.random() > 0.5;
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 8 + 3; 
        
        particlesRef.current.push({
          type: isStar ? 'star' : 'debris',
          x: x,
          y: y,
          vx: Math.cos(angle) * speed * (isStar ? 1.5 : 1), // Stars move faster
          vy: Math.sin(angle) * speed * (isStar ? 1.5 : 1),
          size: Math.random() * (isStar ? 12 : 8) + 4, 
          color: color,
          life: 1.0,
          decay: Math.random() * 0.02 + 0.015, // Slower decay
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.5,
        });
      }
    },
    triggerBeam: (x, y, length, thickness, color, isVertical) => {
      particlesRef.current.push({
        type: 'beam',
        x: isVertical ? x : 0,
        y: isVertical ? 0 : y,
        width: isVertical ? thickness : length,
        height: isVertical ? length : thickness,
        color: color,
        life: 1.0,
        maxLife: 15,
        vertical: isVertical
      });
    },
    triggerRipple: (x, y, color) => {
      particlesRef.current.push({
        type: 'ripple',
        x: x,
        y: y,
        radius: 0,
        maxRadius: Math.max(width, height) * 0.8, // Bigger ripple
        color: color,
        life: 1.0,
        lineWidth: 15
      });
    }
  }));

  // Helper to draw a star shape
  const drawStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) => {
      let rot = Math.PI / 2 * 3;
      let x = cx;
      let y = cy;
      const step = Math.PI / spikes;

      ctx.beginPath();
      ctx.moveTo(cx, cy - outerRadius);
      for (let i = 0; i < spikes; i++) {
          x = cx + Math.cos(rot) * outerRadius;
          y = cy + Math.sin(rot) * outerRadius;
          ctx.lineTo(x, y);
          rot += step;

          x = cx + Math.cos(rot) * innerRadius;
          y = cy + Math.sin(rot) * innerRadius;
          ctx.lineTo(x, y);
          rot += step;
      }
      ctx.lineTo(cx, cy - outerRadius);
      ctx.closePath();
      ctx.fill();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter'; 

      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        
        if (p.type === 'debris' || p.type === 'star') {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.2; // Lighter gravity
          p.rotation += p.rotationSpeed;
          p.life -= p.decay;
          
          if (p.life <= 0) {
            particlesRef.current.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          
          ctx.shadowBlur = 15;
          ctx.shadowColor = p.color;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.life;

          if (p.type === 'star') {
             // Twinkle effect
             const scale = p.life * (0.8 + Math.sin(Date.now() * 0.02) * 0.2);
             ctx.scale(scale, scale);
             drawStar(ctx, 0, 0, 4, p.size, p.size * 0.4);
          } else {
             ctx.scale(p.life, p.life);
             ctx.beginPath();
             ctx.rect(-p.size/2, -p.size/2, p.size, p.size);
             ctx.fill();
          }
          
          ctx.restore();
        
        } else if (p.type === 'beam') {
          p.life -= 0.08; 
          
          if (p.life <= 0) {
            particlesRef.current.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.globalAlpha = p.life;
          ctx.shadowBlur = 30;
          ctx.shadowColor = p.color;
          
          // Outer glow
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - (p.vertical ? 10 : 0), p.y - (p.vertical ? 0 : 10), p.width + (p.vertical ? 20 : 0), p.height + (p.vertical ? 0 : 20));

          // Inner white hot core
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(p.x, p.y, p.width, p.height);
          ctx.restore();

        } else if (p.type === 'ripple') {
          p.radius += 20; // Faster ripple
          p.life -= 0.04;
          p.lineWidth *= 0.96;

          if (p.life <= 0) {
            particlesRef.current.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.lineWidth;
          ctx.globalAlpha = p.life;
          ctx.shadowBlur = 20;
          ctx.shadowColor = p.color;
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute inset-0 pointer-events-none z-30" 
      style={{ width, height }}
    />
  );
});

ParticleSystem.displayName = 'ParticleSystem';