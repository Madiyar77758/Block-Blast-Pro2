import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BOARD_SIZE, getRandomShapes, THEMES } from './constants';
import { GridType, Shape, Position } from './types';
import { ShapeRenderer } from './components/ShapeRenderer';
import { ParticleSystem, ParticleSystemHandle } from './components/ParticleSystem';
import { Trophy, RotateCcw, Target, Volume2, VolumeX } from 'lucide-react';
import { soundManager } from './utils/SoundManager';

// --- Utils defined inline ---
const createEmptyGrid = (): GridType =>
  Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));

const checkCollision = (grid: GridType, shape: Shape, position: Position): boolean => {
  for (let r = 0; r < shape.matrix.length; r++) {
    for (let c = 0; c < shape.matrix[r].length; c++) {
      if (shape.matrix[r][c]) {
        const boardR = position.r + r;
        const boardC = position.c + c;

        if (boardR < 0 || boardR >= BOARD_SIZE || boardC < 0 || boardC >= BOARD_SIZE) {
          return true;
        }
        if (grid[boardR][boardC]) {
          return true;
        }
      }
    }
  }
  return false;
};

const canPlaceShape = (grid: GridType, shape: Shape): boolean => {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!checkCollision(grid, shape, { r, c })) {
        return true;
      }
    }
  }
  return false;
};

// --- Components ---

const GameOverModal = ({ score, highScore, onRestart }: { score: number, highScore: number, onRestart: () => void }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-pop">
    <div className="bg-game-board p-8 rounded-2xl border-2 border-white/10 shadow-2xl text-center max-w-sm w-full mx-4">
      <h2 className="text-4xl font-black text-white mb-2 tracking-tighter uppercase italic">No Moves!</h2>
      <p className="text-gray-400 mb-6">The blocks have taken over.</p>
      
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-game-bg p-4 rounded-xl">
          <p className="text-xs text-gray-500 uppercase font-bold">Score</p>
          <p className="text-2xl font-bold text-white">{score}</p>
        </div>
        <div className="bg-game-bg p-4 rounded-xl">
          <p className="text-xs text-gray-500 uppercase font-bold">Best</p>
          <p className="text-2xl font-bold text-amber-400">{highScore}</p>
        </div>
      </div>

      <button
        onClick={onRestart}
        className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl font-bold text-lg text-white shadow-lg hover:scale-105 transition-transform active:scale-95 flex items-center justify-center gap-2"
      >
        <RotateCcw size={24} />
        Try Again
      </button>
    </div>
  </div>
);

export default function App() {
  // Game State
  const [grid, setGrid] = useState<GridType>(createEmptyGrid());
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [levelProgress, setLevelProgress] = useState(0);
  const [combo, setCombo] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  
  // Visual/Interaction State
  const [shakeClass, setShakeClass] = useState('');
  const [flashClass, setFlashClass] = useState(''); // Screen flash
  const [clearingRows, setClearingRows] = useState<number[]>([]);
  const [clearingCols, setClearingCols] = useState<number[]>([]);
  const [floatingText, setFloatingText] = useState<{id: number, text: string, x: number, y: number, isCombo: boolean}[]>([]);
  const [cellSize, setCellSize] = useState(40); // Dynamic cell size
  const [boardDimensions, setBoardDimensions] = useState({ width: 0, height: 0 });

  const [activeShapeIndex, setActiveShapeIndex] = useState<number | null>(null);
  const [dragPosition, setDragPosition] = useState<{ x: number; y: number } | null>(null);
  const [gridHoverPosition, setGridHoverPosition] = useState<Position | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const particleSystemRef = useRef<ParticleSystemHandle>(null);
  const touchId = useRef<number | null>(null);

  // Init
  useEffect(() => {
    const saved = localStorage.getItem('blockBlastHighScore');
    if (saved) setHighScore(parseInt(saved));
    startNewGame();
    
    const handleResize = () => {
        if (boardRef.current) {
            setCellSize(boardRef.current.offsetWidth / BOARD_SIZE);
            setBoardDimensions({
              width: boardRef.current.offsetWidth,
              height: boardRef.current.offsetHeight
            });
        }
    };
    window.addEventListener('resize', handleResize);
    handleResize(); // Initial measure
    
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const startNewGame = () => {
    setGrid(createEmptyGrid());
    setShapes(getRandomShapes(3, 1));
    setScore(0);
    setLevel(1);
    setLevelProgress(0);
    setCombo(0);
    setGameOver(false);
    setClearingRows([]);
    setClearingCols([]);
    soundManager.playLevelUp();
    
    // Force re-measure to be safe
    if (boardRef.current) {
        setCellSize(boardRef.current.offsetWidth / BOARD_SIZE);
        setBoardDimensions({
          width: boardRef.current.offsetWidth,
          height: boardRef.current.offsetHeight
        });
    }
  };

  const toggleMute = () => {
    const newVal = !isMuted;
    setIsMuted(newVal);
    soundManager.setMuted(newVal);
  };

  // Level & Score
  const XP_PER_LEVEL = 1000;
  const updateScore = (points: number, sourceX?: number, sourceY?: number, isCombo: boolean = false) => {
    const multiplier = 1 + (combo * 0.2); // Higher multiplier
    const finalPoints = Math.floor(points * multiplier);
    
    setScore(prev => {
      const newScore = prev + finalPoints;
      if (newScore > highScore) {
        setHighScore(newScore);
        localStorage.setItem('blockBlastHighScore', newScore.toString());
      }
      return newScore;
    });

    setLevelProgress(prev => {
      const newProgress = prev + finalPoints;
      if (newProgress >= XP_PER_LEVEL * level) {
        setLevel(l => {
          const newLevel = l + 1;
          triggerFloatingText("LEVEL UP!", window.innerWidth / 2, window.innerHeight / 3, true);
          soundManager.playLevelUp();
          return newLevel;
        });
        return newProgress - (XP_PER_LEVEL * level);
      }
      return newProgress;
    });

    if (sourceX !== undefined && sourceY !== undefined && points > 0) {
      triggerFloatingText(`+${finalPoints}`, sourceX, sourceY, false);
      if (isCombo) {
        setTimeout(() => {
            const phrases = ["COMBO!", "SUPER!", "HYPER!", "INSANE!"];
            const phrase = phrases[Math.min(combo - 1, phrases.length - 1)];
            triggerFloatingText(`${combo}x ${phrase}`, sourceX, sourceY - 50, true);
        }, 150);
      }
    }
  };

  const triggerFloatingText = (text: string, x: number, y: number, isCombo: boolean) => {
    const id = Date.now() + Math.random();
    setFloatingText(prev => [...prev, { id, text, x, y, isCombo }]);
    setTimeout(() => {
      setFloatingText(prev => prev.filter(ft => ft.id !== id));
    }, 1200);
  };

  const triggerShake = (intensity: 'light' | 'medium' | 'heavy') => {
      const className = `animate-shake-${intensity}`;
      setShakeClass(className);
      // Remove class after animation finishes to allow re-trigger
      setTimeout(() => setShakeClass(''), 400);
  };
  
  const triggerScreenFlash = () => {
      setFlashClass('animate-screen-flash');
      setTimeout(() => setFlashClass(''), 300);
  };

  // --- Interaction Logic ---

  const handlePointerDown = (index: number, e: React.PointerEvent | React.TouchEvent) => {
    if (gameOver) return;

    soundManager.playPickup();

    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
      touchId.current = e.touches[0].identifier;
    } else {
      clientX = (e as React.PointerEvent).clientX;
      clientY = (e as React.PointerEvent).clientY;
      (e.target as HTMLElement).setPointerCapture((e as React.PointerEvent).pointerId);
    }

    // Refresh cell size to be sure
    if (boardRef.current) {
        const currentSize = boardRef.current.offsetWidth / BOARD_SIZE;
        setCellSize(currentSize);
    }

    setActiveShapeIndex(index);
    setDragPosition({ x: clientX, y: clientY });
  };

  const handlePointerMove = useCallback((e: PointerEvent | TouchEvent) => {
    if (activeShapeIndex === null) return;
    if (e.cancelable) e.preventDefault();

    let clientX, clientY;
    if ('touches' in e) {
        const touch = Array.from(e.touches).find(t => t.identifier === touchId.current);
        if (!touch) return;
        clientX = touch.clientX;
        clientY = touch.clientY;
    } else {
        clientX = (e as PointerEvent).clientX;
        clientY = (e as PointerEvent).clientY;
    }

    // Snap Logic Variables
    let snappedX = clientX;
    let snappedY = clientY;
    let newGridHoverPosition = null;

    if (boardRef.current) {
      const boardRect = boardRef.current.getBoundingClientRect();
      const currentCellSize = boardRect.width / BOARD_SIZE;
      const shape = shapes[activeShapeIndex];
      
      const VISUAL_LIFT = 100;
      
      const shapeWidth = shape.matrix[0].length * currentCellSize;
      const shapeHeight = shape.matrix.length * currentCellSize;

      // Calculate the "finger" position relative to the center of the shape
      const visualLeft = clientX - (shapeWidth / 2);
      const visualTop = clientY - VISUAL_LIFT - (shapeHeight / 2);

      const relativeX = visualLeft - boardRect.left;
      const relativeY = visualTop - boardRect.top;

      const c = Math.round(relativeX / currentCellSize);
      const r = Math.round(relativeY / currentCellSize);

      // Check if this calculated grid position is valid
      if (
          r >= 0 && r + shape.matrix.length <= BOARD_SIZE &&
          c >= 0 && c + shape.matrix[0].length <= BOARD_SIZE
      ) {
          // Allow snapping ANYTIME valid bounds are met
          const targetX = boardRect.left + (c * currentCellSize) + (shapeWidth / 2);
          const targetY = boardRect.top + (r * currentCellSize) + (shapeHeight / 2) + VISUAL_LIFT;
          
          const SNAP_THRESHOLD = currentCellSize * 1.5; // Very generous snap
          
          // Only snap if we are relatively close
          if (Math.abs(clientX - targetX) < SNAP_THRESHOLD && Math.abs(clientY - targetY) < SNAP_THRESHOLD) {
             snappedX = targetX;
             snappedY = targetY;
             newGridHoverPosition = { r, c };
          }
      }
    }

    setDragPosition({ x: snappedX, y: snappedY });
    setGridHoverPosition(newGridHoverPosition);

  }, [activeShapeIndex, shapes]);

  const handlePointerUp = useCallback(() => {
    if (activeShapeIndex === null) return;

    const shape = shapes[activeShapeIndex];
    
    if (gridHoverPosition && !checkCollision(grid, shape, gridHoverPosition)) {
      placeShape(activeShapeIndex, gridHoverPosition);
    } else {
      soundManager.playError();
    }

    setActiveShapeIndex(null);
    setDragPosition(null);
    setGridHoverPosition(null);
    touchId.current = null;
  }, [activeShapeIndex, gridHoverPosition, grid, shapes, level]);

  // Global listeners
  useEffect(() => {
    if (activeShapeIndex !== null) {
      window.addEventListener('pointermove', handlePointerMove as any, { passive: false });
      window.addEventListener('pointerup', handlePointerUp as any);
      window.addEventListener('touchmove', handlePointerMove as any, { passive: false });
      window.addEventListener('touchend', handlePointerUp as any);
    }
    return () => {
      window.removeEventListener('pointermove', handlePointerMove as any);
      window.removeEventListener('pointerup', handlePointerUp as any);
      window.removeEventListener('touchmove', handlePointerMove as any);
      window.removeEventListener('touchend', handlePointerUp as any);
    };
  }, [activeShapeIndex, handlePointerMove, handlePointerUp]);

  // Helper to find Hex color from Tailwind class using Theme
  const getParticleColor = (colorClass: string) => {
    const themeIndex = (level - 1) % THEMES.length;
    const theme = THEMES[themeIndex];
    const colorIdx = theme.colors.findIndex(c => c === colorClass);
    return colorIdx !== -1 && theme.hex ? theme.hex[colorIdx] : '#ffffff';
  };

  const placeShape = (shapeIndex: number, position: Position) => {
    const shape = shapes[shapeIndex];
    const newGrid = grid.map(row => [...row]);
    
    soundManager.playDrop();

    // 1. Place
    let blocksPlaced = 0;
    for (let r = 0; r < shape.matrix.length; r++) {
      for (let c = 0; c < shape.matrix[r].length; c++) {
        if (shape.matrix[r][c]) {
          newGrid[position.r + r][position.c + c] = shape.color;
          blocksPlaced++;
        }
      }
    }

    // 2. Scan Lines
    const fullRows: number[] = [];
    const fullCols: number[] = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (newGrid[r].every(cell => cell !== null)) fullRows.push(r);
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
        let isFull = true;
        for (let r = 0; r < BOARD_SIZE; r++) {
            if (newGrid[r][c] === null) {
                isFull = false;
                break;
            }
        }
        if (isFull) fullCols.push(c);
    }

    // Logic for cleanup
    let finalGrid = newGrid;
    if (fullRows.length > 0 || fullCols.length > 0) {
        finalGrid = newGrid.map(row => [...row]);
        
        const cellsToExplode: {r: number, c: number, color: string}[] = [];
        const themeIndex = (level - 1) % THEMES.length;
        const beamColor = THEMES[themeIndex].hex[0]; // Primary theme color for beams/ripples

        fullRows.forEach(r => {
            // Trigger Beam
            if (boardRef.current && particleSystemRef.current) {
                const y = (r * cellSize) + (cellSize / 2);
                particleSystemRef.current.triggerBeam(0, y, boardDimensions.width, cellSize * 0.8, beamColor, false);
            }

            for(let c=0; c<BOARD_SIZE; c++) {
                if (newGrid[r][c]) {
                    cellsToExplode.push({r, c, color: newGrid[r][c]!});
                    finalGrid[r][c] = null;
                }
            }
        });
        
        fullCols.forEach(c => {
             // Trigger Beam
             if (boardRef.current && particleSystemRef.current) {
                const x = (c * cellSize) + (cellSize / 2);
                particleSystemRef.current.triggerBeam(x, 0, boardDimensions.height, cellSize * 0.8, beamColor, true);
            }

            for(let r=0; r<BOARD_SIZE; r++) {
                if (newGrid[r][c]) {
                    // Check if not already added (intersection)
                    if (!cellsToExplode.find(item => item.r === r && item.c === c)) {
                        cellsToExplode.push({r, c, color: newGrid[r][c]!});
                        finalGrid[r][c] = null;
                    }
                }
            }
        });

        // Trigger Explosion Effects
        if (boardRef.current && particleSystemRef.current) {
            cellsToExplode.forEach(cell => {
                const x = (cell.c * cellSize) + (cellSize / 2);
                const y = (cell.r * cellSize) + (cellSize / 2);
                const colorHex = getParticleColor(cell.color);
                particleSystemRef.current?.explode(x, y, colorHex);
            });
            
            // Trigger Shockwave at the center of the board if it's a big combo
            if (fullRows.length + fullCols.length >= 2 || combo > 1) {
                particleSystemRef.current.triggerRipple(boardDimensions.width / 2, boardDimensions.height / 2, '#ffffff');
            }
        }
    }

    // 3. Update State & Immediate Replenishment
    const nextShapes = [...shapes];
    const replacementShape = getRandomShapes(1, level)[0];
    nextShapes[shapeIndex] = replacementShape;

    setGrid(newGrid);
    setShapes(nextShapes);
    
    if (fullRows.length > 0 || fullCols.length > 0) {
        setClearingRows(fullRows);
        setClearingCols(fullCols);
        
        const linesCleared = fullRows.length + fullCols.length;
        const placePoints = blocksPlaced * 10;
        const linePoints = linesCleared * 100 * linesCleared; 
        const totalPoints = placePoints + linePoints;
        
        const newCombo = combo + 1;
        setCombo(newCombo);
        updateScore(totalPoints, window.innerWidth/2, window.innerHeight/2, true);
        
        soundManager.playClear(linesCleared, newCombo);
        if (newCombo >= 2) soundManager.playComboImpact(newCombo);

        // --- Juiciness: Dynamic Shake & Flash ---
        if (linesCleared >= 3 || newCombo > 2) {
            triggerShake('heavy');
            triggerScreenFlash();
        } else if (linesCleared >= 2) {
            triggerShake('medium');
            triggerScreenFlash();
        } else if (linesCleared === 1) {
            triggerShake('light');
        }

        // Fast clear for responsiveness
        setTimeout(() => {
            setGrid(finalGrid);
            setClearingRows([]);
            setClearingCols([]);
            
            // Check game end against the clean grid
            checkGameEnd(nextShapes, finalGrid);
        }, 250); // Slightly slower for impact
    } else {
        setCombo(0);
        updateScore(blocksPlaced * 10);
        // Check game end against current filled grid (no lines cleared)
        checkGameEnd(nextShapes, newGrid);
    }
  };

  const checkGameEnd = (currentShapes: Shape[], currentGrid: GridType) => {
      // Check if ANY of the shapes can be placed
      const canMove = currentShapes.some(shape => shape && canPlaceShape(currentGrid, shape));
      
      if (!canMove) {
          setGameOver(true);
          soundManager.playGameOver();
      }
  };

  const themeName = THEMES[(level - 1) % THEMES.length].name;

  return (
    <div className={`min-h-screen bg-game-bg text-white overflow-hidden flex flex-col items-center justify-start py-4 select-none touch-none transition-colors duration-1000 ${combo > 3 ? 'bg-indigo-950' : ''}`}>
      
      {/* Screen Flash Overlay */}
      <div className={`fixed inset-0 bg-white pointer-events-none opacity-0 z-50 mix-blend-overlay ${flashClass}`} />

      {/* Header */}
      <div className="w-full max-w-md px-6 mb-2 flex justify-between items-center z-10">
        <div>
            <div className="flex items-center gap-2 text-amber-400">
                <Trophy size={20} />
                <span className="font-bold text-xl">{highScore}</span>
            </div>
            <button 
                onClick={toggleMute}
                className="mt-1 text-gray-400 hover:text-white transition-colors"
            >
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
        </div>
        
        <div className={`flex flex-col items-center transition-transform ${shakeClass === 'animate-shake-heavy' ? 'scale-110' : ''}`}>
            <h1 className="text-3xl font-black italic tracking-widest text-transparent bg-clip-text bg-gradient-to-br from-indigo-400 to-purple-500">
                BLOCK
            </h1>
            <div className="text-4xl font-black text-white leading-none drop-shadow-lg">
                {score}
            </div>
        </div>

        <div className="text-right">
             <div className="flex items-center justify-end gap-2 text-indigo-400">
                <Target size={20} />
                <span className="font-bold text-xl">Lvl {level}</span>
            </div>
             <div className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">{themeName}</div>
             <div className="w-16 h-2 bg-gray-700 rounded-full overflow-hidden ml-auto">
                 <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${(levelProgress / (XP_PER_LEVEL * level)) * 100}%` }}></div>
             </div>
        </div>
      </div>

      {/* Game Board Container */}
      <div className="relative p-1">
        
        {/* The Board */}
        <div 
            ref={boardRef}
            className={`
                bg-game-board p-3 rounded-xl shadow-2xl border-4 border-game-cell relative z-0 
                ${shakeClass}
                transition-all duration-300
                ${combo > 2 ? 'shadow-[0_0_50px_rgba(99,102,241,0.6)] border-indigo-500/50' : ''}
            `}
            style={{ width: 'min(90vw, 360px)', height: 'min(90vw, 360px)' }}
        >
            {/* Particle Layer - Renders ON TOP of grid but inside board container */}
            <ParticleSystem 
                ref={particleSystemRef}
                width={boardDimensions.width}
                height={boardDimensions.height}
            />

            <div 
                className="grid w-full h-full gap-1"
                style={{ 
                    gridTemplateColumns: `repeat(${BOARD_SIZE}, 1fr)`,
                    gridTemplateRows: `repeat(${BOARD_SIZE}, 1fr)` 
                }}
            >
                {grid.map((row, r) => 
                    row.map((cell, c) => {
                        const isClearing = clearingRows.includes(r) || clearingCols.includes(c);
                        const isGhost = gridHoverPosition && 
                                        activeShapeIndex !== null &&
                                        shapes[activeShapeIndex] &&
                                        r >= gridHoverPosition.r && 
                                        r < gridHoverPosition.r + shapes[activeShapeIndex].matrix.length &&
                                        c >= gridHoverPosition.c &&
                                        c < gridHoverPosition.c + shapes[activeShapeIndex].matrix[0].length &&
                                        shapes[activeShapeIndex].matrix[r - gridHoverPosition.r][c - gridHoverPosition.c] === 1;

                        return (
                            <div 
                                key={`${r}-${c}`}
                                className={`
                                    relative rounded-md transition-all duration-200
                                    ${cell ? cell : 'bg-game-cell'}
                                    ${isClearing ? 'scale-0 opacity-0 z-10 bg-white shadow-[0_0_20px_white]' : ''} 
                                    ${!cell && isGhost ? shapes[activeShapeIndex!].color + ' opacity-50' : ''}
                                    ${isGhost ? 'ring-2 ring-white/50' : ''} 
                                `}
                            >
                                {/* Inner bevel for empty cells */}
                                {!cell && !isGhost && (
                                    <div className="absolute inset-1 rounded-sm bg-black/20 pointer-events-none" />
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>

        {/* Floating Text */}
        {floatingText.map(ft => (
          <div
            key={ft.id}
            className={`fixed pointer-events-none font-black text-white drop-shadow-[0_4px_0_rgba(0,0,0,0.5)] z-50 animate-bounce-sm
              ${ft.isCombo ? 'text-5xl italic text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-orange-400 to-red-500 scale-125' : 'text-3xl'}
            `}
            style={{ 
                left: ft.x, 
                top: ft.y, 
                transform: 'translate(-50%, -50%)',
                textShadow: ft.isCombo ? '0 0 20px rgba(255,165,0,0.8)' : '0 0 10px rgba(255,255,255,0.5)'
            }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* Inventory */}
      <div className="flex-1 w-full max-w-md flex items-center justify-around px-2 pb-8 pt-4 z-10">
        {shapes.map((shape, index) => {
            if (!shape) return <div key={index} className="w-20 h-20" />; 
            
            const isDragging = activeShapeIndex === index;
            const maxDim = Math.max(shape.matrix.length, shape.matrix[0].length);
            const scale = maxDim > 3 ? 0.5 : maxDim === 3 ? 0.6 : 0.8;

            return (
                <div 
                    key={shape.id} // Shape ID ensures fresh animations when replenished
                    className={`shape-container relative w-24 h-24 flex items-center justify-center transition-opacity animate-slide-up ${isDragging ? 'opacity-0' : 'opacity-100'}`}
                    // animationDelay removed for instant single items to appear faster
                    onPointerDown={(e) => handlePointerDown(index, e)}
                >
                    <div style={{ transform: `scale(${scale})` }}>
                        <ShapeRenderer shape={shape} size={30} />
                    </div>
                </div>
            );
        })}
      </div>

      {/* Dragging Portal */}
      {activeShapeIndex !== null && dragPosition && shapes[activeShapeIndex] && (
          <div 
            className="fixed pointer-events-none z-50 transition-[left,top] duration-75 ease-out"
            style={{
                left: dragPosition.x,
                top: dragPosition.y - 100, // Matches the VISUAL_LIFT in handlePointerMove
                transform: 'translate(-50%, -50%)', 
            }}
          >
              <ShapeRenderer 
                  shape={shapes[activeShapeIndex]} 
                  size={cellSize} // Use exact board cell size
                  className="drop-shadow-2xl opacity-90" 
              />
          </div>
      )}

      {/* Combo Indicator - Now integrated into FloatingText mainly, but keep persistent high combo */}
      {combo > 2 && (
          <div className="fixed top-1/4 right-4 pointer-events-none animate-pulse">
             <div className={`text-transparent bg-clip-text bg-gradient-to-br from-yellow-400 to-red-600 font-black text-4xl -rotate-12 drop-shadow-lg transition-transform scale-150`}>
                 {combo}x
             </div>
             <div className="text-white font-bold text-sm uppercase tracking-widest text-center">Fire!</div>
          </div>
      )}

      {gameOver && (
        <GameOverModal score={score} highScore={highScore} onRestart={startNewGame} />
      )}
      
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
          <div className={`absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-900/20 rounded-full blur-3xl animate-pulse ${combo > 2 ? 'bg-red-900/40 duration-300' : ''}`} />
          <div className={`absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-900/20 rounded-full blur-3xl animate-pulse ${combo > 2 ? 'bg-orange-900/40 duration-300' : ''}`} style={{ animationDelay: '1s'}} />
      </div>

    </div>
  );
}