
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

// --- Constants ---
const COLS = 10;
const ROWS = 20;
const BASE_SPEED = 800; // ms

// Tetromino Definitions
const TETROMINOS = {
  I: { shape: [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]], color: 'bg-cyan-400' },
  J: { shape: [[0, 1, 0], [0, 1, 0], [1, 1, 0]], color: 'bg-blue-500' },
  L: { shape: [[0, 1, 0], [0, 1, 0], [0, 1, 1]], color: 'bg-orange-500' },
  O: { shape: [[1, 1], [1, 1]], color: 'bg-yellow-400' },
  S: { shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: 'bg-green-500' },
  T: { shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: 'bg-purple-500' },
  Z: { shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: 'bg-red-500' },
};

const TETROMINO_KEYS = Object.keys(TETROMINOS) as Array<keyof typeof TETROMINOS>;

type GridCell = { color: string; locked: boolean } | null;

const BlockBlast: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const HIGHSCORE_KEY = `ZOEY_TETRIS_HIGHSCORE_${userName}`;

  // Game State
  const [grid, setGrid] = useState<GridCell[][]>(createEmptyGrid());
  const [activePiece, setActivePiece] = useState<any>(null); // { shape, color, x, y }
  const [nextPieceType, setNextPieceType] = useState<keyof typeof TETROMINOS>(randomTetromino());
  
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [linesClearedTotal, setLinesClearedTotal] = useState(0);

  // Refs for loop management to avoid stale state
  const gridRef = useRef(grid);
  const activePieceRef = useRef(activePiece);
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);
  const dropCounterRef = useRef<number>(0);
  const speedRef = useRef(BASE_SPEED);

  // Control Repeating Refs
  const repeatTimeoutRef = useRef<any>(null);
  const repeatIntervalRef = useRef<any>(null);

  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);

  useEffect(() => {
    activePieceRef.current = activePiece;
  }, [activePiece]);

  // Init
  useEffect(() => {
    const saved = localStorage.getItem(HIGHSCORE_KEY);
    if (saved) setHighScore(parseInt(saved));
    spawnPiece();
    setIsPaused(false);
    requestRef.current = requestAnimationFrame(gameLoop);
    
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      stopRepeat();
    };
  }, []);

  function createEmptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function randomTetromino() {
    return TETROMINO_KEYS[Math.floor(Math.random() * TETROMINO_KEYS.length)];
  }

  // --- Game Logic ---

  const spawnPiece = () => {
    const type = nextPieceType;
    const def = TETROMINOS[type];
    const newPiece = {
      shape: def.shape,
      color: def.color,
      x: Math.floor(COLS / 2) - Math.floor(def.shape[0].length / 2),
      y: 0
    };

    // Check immediate collision (Game Over)
    if (checkCollision(newPiece, gridRef.current, { x: 0, y: 0 })) {
      setGameOver(true);
      setScore(s => {
          if (s > highScore) {
              setHighScore(s);
              localStorage.setItem(HIGHSCORE_KEY, s.toString());
          }
          return s;
      });
      audioService.playError();
      return;
    }

    setActivePiece(newPiece);
    setNextPieceType(randomTetromino());
  };

  const gameLoop = (time: number) => {
    if (gameOver || isPaused) {
       requestRef.current = requestAnimationFrame(gameLoop);
       return;
    }

    const deltaTime = time - lastTimeRef.current;
    lastTimeRef.current = time;

    dropCounterRef.current += deltaTime;

    if (dropCounterRef.current > speedRef.current) {
      drop();
    }

    requestRef.current = requestAnimationFrame(gameLoop);
  };

  const checkCollision = (piece: any, currentGrid: GridCell[][], { x: moveX, y: moveY }: { x: number, y: number }) => {
    for (let y = 0; y < piece.shape.length; y++) {
      for (let x = 0; x < piece.shape[y].length; x++) {
        if (piece.shape[y][x] !== 0) {
          const newX = piece.x + x + moveX;
          const newY = piece.y + y + moveY;

          // Bounds
          if (newX < 0 || newX >= COLS || newY >= ROWS) return true;

          // Locked blocks
          if (newY >= 0 && currentGrid[newY][newX]?.locked) return true;
        }
      }
    }
    return false;
  };

  const rotate = (matrix: number[][]) => {
    // Transpose + Reverse rows
    return matrix[0].map((val, index) => matrix.map(row => row[index]).reverse());
  };

  const playerRotate = () => {
    if (gameOver || isPaused || !activePiece) return;
    
    const rotatedShape = rotate(activePiece.shape);
    const clonedPiece = { ...activePiece, shape: rotatedShape };

    // Basic Wall Kick (Try center, try left, try right)
    let offset = 0;
    if (!checkCollision(clonedPiece, grid, { x: 0, y: 0 })) {
        offset = 0;
    } else if (!checkCollision(clonedPiece, grid, { x: 1, y: 0 })) {
        offset = 1;
    } else if (!checkCollision(clonedPiece, grid, { x: -1, y: 0 })) {
        offset = -1;
    } else {
        return; // Rotation invalid
    }

    setActivePiece({ ...clonedPiece, x: clonedPiece.x + offset });
    audioService.playClick();
  };

  const playerMove = (dir: -1 | 1) => {
    if (gameOver || isPaused || !activePiece) return;
    if (!checkCollision(activePiece, grid, { x: dir, y: 0 })) {
      setActivePiece({ ...activePiece, x: activePiece.x + dir });
    }
  };

  const drop = () => {
    if (gameOver || isPaused || !activePieceRef.current) return;
    
    if (!checkCollision(activePieceRef.current, gridRef.current, { x: 0, y: 1 })) {
      setActivePiece((prev: any) => ({ ...prev, y: prev.y + 1 }));
      dropCounterRef.current = 0;
    } else {
      lockPiece();
    }
  };

  const lockPiece = () => {
    const piece = activePieceRef.current;
    const newGrid = gridRef.current.map(row => [...row]);

    // Burn piece into grid
    piece.shape.forEach((row: number[], y: number) => {
      row.forEach((value, x) => {
        if (value !== 0) {
           const boardY = piece.y + y;
           const boardX = piece.x + x;
           if (boardY >= 0 && boardY < ROWS) {
               newGrid[boardY][boardX] = { color: piece.color, locked: true };
           }
        }
      });
    });

    audioService.playPop();

    // Clear Lines
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
        if (newGrid[y].every(cell => cell !== null && cell.locked)) {
            newGrid.splice(y, 1);
            newGrid.unshift(Array(COLS).fill(null));
            cleared++;
            y++; // Check same index again (since rows shifted down)
        }
    }

    if (cleared > 0) {
        audioService.playSuccess();
        const pts = [0, 40, 100, 300, 1200][cleared] * level;
        setScore(s => s + pts);
        
        // Level Up
        setLinesClearedTotal(prev => {
            const total = prev + cleared;
            const newLevel = Math.floor(total / 10) + 1;
            if (newLevel > level) {
                setLevel(newLevel);
                speedRef.current = Math.max(100, BASE_SPEED - (newLevel * 50));
                audioService.playMagic();
            }
            return total;
        });
        
        addStars(cleared * 2);
    }

    setGrid(newGrid);
    spawnPiece();
  };

  const hardDrop = () => {
      if (gameOver || isPaused || !activePiece) return;
      let tempY = 0;
      // Calculate drop distance
      while (!checkCollision(activePiece, grid, { x: 0, y: tempY + 1 })) {
          tempY++;
      }
      // Apply move immediately
      const droppedPiece = { ...activePiece, y: activePiece.y + tempY };
      
      // Update ref manually to ensure lockPiece uses latest coordinate
      activePieceRef.current = droppedPiece; 
      
      // We manually lock because the game loop might not tick fast enough
      const newGrid = gridRef.current.map(row => [...row]);
      droppedPiece.shape.forEach((row: number[], y: number) => {
        row.forEach((value: number, x: number) => {
            if (value !== 0) {
               const boardY = droppedPiece.y + y;
               const boardX = droppedPiece.x + x;
               if (boardY >= 0 && boardY < ROWS) {
                   newGrid[boardY][boardX] = { color: droppedPiece.color, locked: true };
               }
            }
        });
      });
      
      // Audio
      audioService.playPop();

      // Clear Lines logic duplicated for hard drop instant update
      let cleared = 0;
      for (let y = ROWS - 1; y >= 0; y--) {
          if (newGrid[y].every((cell: any) => cell !== null && cell.locked)) {
              newGrid.splice(y, 1);
              newGrid.unshift(Array(COLS).fill(null));
              cleared++;
              y++;
          }
      }
      
      if (cleared > 0) {
          audioService.playSuccess();
          const pts = [0, 40, 100, 300, 1200][cleared] * level;
          setScore(s => s + pts);
          setLinesClearedTotal(prev => prev + cleared); // simplified level up check here
          addStars(cleared * 2);
      }

      setGrid(newGrid);
      spawnPiece();
  };

  // Keyboard Controls
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (gameOver) return;
      if (e.key === 'ArrowLeft') playerMove(-1);
      if (e.key === 'ArrowRight') playerMove(1);
      if (e.key === 'ArrowDown') drop();
      if (e.key === 'ArrowUp') playerRotate();
      if (e.key === ' ') hardDrop();
      if (e.key === 'p') setIsPaused(prev => !prev);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activePiece, gameOver, isPaused, grid]);

  // Restart
  const restart = () => {
    setGrid(createEmptyGrid());
    setScore(0);
    setLevel(1);
    setLinesClearedTotal(0);
    speedRef.current = BASE_SPEED;
    setGameOver(false);
    spawnPiece();
    setIsPaused(false);
  };

  // Ghost Piece Calculation
  let ghostY = 0;
  if (activePiece && !gameOver && !isPaused) {
      while (!checkCollision(activePiece, grid, { x: 0, y: ghostY + 1 })) {
          ghostY++;
      }
  }

  // --- Smooth Touch Controls Logic ---
  
  const stopRepeat = () => {
      if (repeatTimeoutRef.current) clearTimeout(repeatTimeoutRef.current);
      if (repeatIntervalRef.current) clearInterval(repeatIntervalRef.current);
  };

  const handleControlDown = (e: React.PointerEvent, action: () => void) => {
      e.preventDefault(); // Prevent accidental selection or scroll
      e.currentTarget.setPointerCapture(e.pointerId); // Capture pointer
      
      action(); // Immediate trigger

      // Setup repeat
      stopRepeat();
      repeatTimeoutRef.current = setTimeout(() => {
          repeatIntervalRef.current = setInterval(() => {
              action();
          }, 80); // Fast repeat rate
      }, 250); // Initial delay
  };

  const handleControlUp = (e: React.PointerEvent) => {
      e.preventDefault();
      stopRepeat();
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 font-fredoka relative overflow-hidden select-none touch-none">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 bg-slate-800 border-b border-slate-700 z-10">
            <button onClick={onBack} className="text-slate-400 font-bold hover:text-white">← Quit</button>
            <div className="flex flex-col items-center">
                 <h1 className="text-white font-black text-xl tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500">BLOCK BLAST</h1>
                 <div className="flex gap-4 text-xs font-bold text-slate-400">
                     <span>Lvl: {level}</span>
                     <span>High: {highScore}</span>
                 </div>
            </div>
            <div className="text-yellow-400 font-black text-xl">{score}</div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex gap-2 p-2 justify-center items-start overflow-hidden">
            
            {/* Left Panel: Hold/Stats (Simplified to Zoey) */}
            <div className="hidden sm:flex flex-col gap-4 w-24 pt-8">
                 <div className="transform scale-90">
                    <ZoeyAvatar mood={gameOver ? 'sad' : score > 500 ? 'excited' : 'happy'} size="sm" />
                 </div>
            </div>

            {/* Game Board */}
            <div className="relative border-4 border-slate-700 bg-black/50 rounded-lg overflow-hidden shadow-2xl">
                 {/* Grid Rendering */}
                 <div 
                    className="grid grid-cols-10 grid-rows-20"
                    style={{ width: 'min(70vw, 300px)', height: 'min(140vw, 600px)' }}
                 >
                    {grid.map((row, y) => (
                        row.map((cell, x) => {
                            let cellClass = "border border-white/5"; // Empty cell style
                            let bgClass = "";

                            // Locked Blocks
                            if (cell) {
                                bgClass = cell.color;
                                cellClass = "border border-black/20 shadow-inner";
                            }

                            // Active Piece
                            if (activePiece && !gameOver) {
                                const localY = y - activePiece.y;
                                const localX = x - activePiece.x;
                                if (localY >= 0 && localY < activePiece.shape.length &&
                                    localX >= 0 && localX < activePiece.shape[0].length &&
                                    activePiece.shape[localY][localX]) {
                                        bgClass = activePiece.color;
                                        cellClass = "border border-white/40"; // Active highlight
                                }
                            }

                            // Ghost Piece
                            if (activePiece && !gameOver && !cell) {
                                const ghostGlobalY = activePiece.y + ghostY;
                                const localY = y - ghostGlobalY;
                                const localX = x - activePiece.x;
                                
                                if (localY >= 0 && localY < activePiece.shape.length &&
                                    localX >= 0 && localX < activePiece.shape[0].length &&
                                    activePiece.shape[localY][localX]) {
                                        bgClass = activePiece.color.replace('bg-', 'bg-opacity-20 bg-'); // Transparent version
                                        cellClass = "border border-white/10";
                                }
                            }

                            return (
                                <div key={`${y}-${x}`} className={`w-full h-full ${bgClass} ${cellClass}`}></div>
                            );
                        })
                    ))}
                 </div>

                 {/* Game Over Overlay */}
                 {gameOver && (
                     <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                         <div className="text-center">
                             <h2 className="text-4xl font-black text-red-500 mb-2 animate-bounce">GAME OVER</h2>
                             <p className="text-white font-bold mb-6">Score: {score}</p>
                             <button 
                                 onClick={restart}
                                 className="bg-green-500 text-white font-black py-3 px-8 rounded-full shadow-lg active:scale-95 transition-transform"
                             >
                                 Try Again
                             </button>
                         </div>
                     </div>
                 )}
                 
                 {/* Pause Overlay */}
                 {isPaused && !gameOver && (
                     <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                         <button 
                             onClick={() => setIsPaused(false)}
                             className="text-white text-6xl font-black opacity-80 hover:opacity-100 hover:scale-110 transition-transform"
                         >
                             ▶️
                         </button>
                     </div>
                 )}
            </div>

            {/* Right Panel: Next Piece */}
            <div className="w-20 pt-4 flex flex-col items-center gap-4">
                <div className="text-slate-400 text-xs font-bold uppercase tracking-wider">Next</div>
                <div className="w-16 h-16 bg-slate-800 rounded-lg flex items-center justify-center border border-slate-700 shadow-inner">
                    <div className={`grid gap-0.5`} style={{ gridTemplateColumns: `repeat(${TETROMINOS[nextPieceType].shape[0].length}, 10px)` }}>
                        {TETROMINOS[nextPieceType].shape.map((row, r) => 
                            row.map((val, c) => (
                                <div key={`${r}-${c}`} className={`w-2.5 h-2.5 ${val ? TETROMINOS[nextPieceType].color : 'bg-transparent'}`}></div>
                            ))
                        )}
                    </div>
                </div>
                
                {/* Mobile Pause Button */}
                <button 
                    onClick={() => setIsPaused(!isPaused)}
                    className="mt-4 w-10 h-10 rounded-full bg-slate-800 text-white flex items-center justify-center shadow-lg active:bg-slate-700"
                >
                    {isPaused ? '▶️' : '⏸️'}
                </button>
            </div>
        </div>

        {/* Mobile Controls Overlay */}
        <div className="h-48 bg-slate-800 border-t border-slate-700 p-4 grid grid-cols-3 gap-4 pb-8 z-20 select-none">
             {/* Left */}
             <button 
                className="bg-slate-700 rounded-2xl shadow-[0_4px_0_rgb(51,65,85)] active:translate-y-1 active:shadow-none flex items-center justify-center text-3xl touch-manipulation"
                onPointerDown={(e) => handleControlDown(e, () => playerMove(-1))}
                onPointerUp={handleControlUp}
                onPointerLeave={handleControlUp}
                onContextMenu={(e) => e.preventDefault()}
             >
                 ⬅️
             </button>

             {/* Center Group (Rotate / Down) */}
             <div className="flex flex-col gap-2">
                 <button 
                    className="flex-1 bg-purple-600 rounded-xl shadow-[0_4px_0_rgb(88,28,135)] active:translate-y-1 active:shadow-none flex items-center justify-center touch-manipulation"
                    onPointerDown={(e) => handleControlDown(e, () => playerRotate())}
                    onPointerUp={handleControlUp}
                    onPointerLeave={handleControlUp}
                    onContextMenu={(e) => e.preventDefault()}
                 >
                     <span className="text-2xl font-black text-white">⟳</span>
                 </button>
                 <button 
                    className="flex-1 bg-slate-700 rounded-xl shadow-[0_4px_0_rgb(51,65,85)] active:translate-y-1 active:shadow-none flex items-center justify-center touch-manipulation"
                    onPointerDown={(e) => handleControlDown(e, () => drop())}
                    onPointerUp={handleControlUp}
                    onPointerLeave={handleControlUp}
                    onContextMenu={(e) => e.preventDefault()}
                 >
                     ⬇️
                 </button>
             </div>

             {/* Right */}
             <button 
                className="bg-slate-700 rounded-2xl shadow-[0_4px_0_rgb(51,65,85)] active:translate-y-1 active:shadow-none flex items-center justify-center text-3xl touch-manipulation"
                onPointerDown={(e) => handleControlDown(e, () => playerMove(1))}
                onPointerUp={handleControlUp}
                onPointerLeave={handleControlUp}
                onContextMenu={(e) => e.preventDefault()}
             >
                 ➡️
             </button>

             {/* Hard Drop Button (Wide bottom) */}
             <button 
                 className="col-span-3 bg-cyan-600 rounded-xl py-4 shadow-[0_4px_0_rgb(8,145,178)] active:translate-y-1 active:shadow-none flex items-center justify-center font-black text-white uppercase tracking-wider text-sm mt-[-10px] z-10 touch-manipulation"
                 onPointerDown={(e) => { e.preventDefault(); hardDrop(); }}
             >
                 Hard Drop ⏬
             </button>
        </div>
    </div>
  );
};

export default BlockBlast;
