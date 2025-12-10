
import React, { useState, useRef, useEffect, useCallback } from 'react';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';
import { generateConstellation } from '../services/geminiService';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

interface Point {
    x: number;
    y: number;
}

interface Shape {
    id: string;
    label: string;
    points: Point[];
    icon: string; // Emoji to reveal
    color: string; // Line color
}

// Fallbacks in case AI fails or for offline
const FALLBACK_SHAPES: Shape[] = [
    {
        id: '1',
        label: 'Number One',
        points: [{x: 50, y: 20}, {x: 50, y: 50}, {x: 50, y: 80}],
        icon: '1️⃣',
        color: '#FCD34D'
    },
    {
        id: 'tri',
        label: 'Triangle',
        points: [{x: 50, y: 20}, {x: 80, y: 75}, {x: 20, y: 75}, {x: 50, y: 20}],
        icon: '🔺',
        color: '#4ADE80'
    }
];

const ConstellationTracer: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const LEVEL_KEY = `ZOEY_CONSTELLATION_LEVEL_${userName}`;
  
  const [level, setLevel] = useState(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });

  const [currentShape, setCurrentShape] = useState<Shape>(FALLBACK_SHAPES[0]);
  const [connectedIndices, setConnectedIndices] = useState<number[]>([0]); 
  const [isComplete, setIsComplete] = useState(false);
  const [cursorPos, setCursorPos] = useState<Point | null>(null);
  const [loading, setLoading] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
      localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  const loadNewShape = useCallback(async (lvl: number) => {
      setLoading(true);
      setIsComplete(false);
      setConnectedIndices([0]);
      setCursorPos(null);

      // Determine difficulty
      let difficulty: 'easy' | 'medium' | 'hard' = 'easy';
      if (lvl > 3) difficulty = 'medium';
      if (lvl > 7) difficulty = 'hard';

      try {
          const data = await generateConstellation(difficulty);
          setCurrentShape({
              id: `ai-${Date.now()}`,
              ...data
          });
      } catch (e) {
          console.error("AI Constellation failed, using fallback", e);
          // Cycle through fallbacks if AI fails
          const fallbackIndex = lvl % FALLBACK_SHAPES.length;
          setCurrentShape(FALLBACK_SHAPES[fallbackIndex]);
      } finally {
          setLoading(false);
      }
  }, []);

  // Initial Load
  useEffect(() => {
      // We use the first fallback immediately, but if we wanted AI from start:
      // loadNewShape(1);
  }, []);

  const handleInteraction = (clientX: number, clientY: number) => {
      if (isComplete || loading) return;
      
      // Get SVG coordinates
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * 100;
      const y = ((clientY - rect.top) / rect.height) * 100;
      
      setCursorPos({x, y});

      // Check proximity to next point
      const lastIndex = connectedIndices[connectedIndices.length - 1];
      const nextIndex = lastIndex + 1;

      if (nextIndex < currentShape.points.length) {
          const target = currentShape.points[nextIndex];
          // Calculate distance percentage relative to SVG viewbox 100x100
          const dist = Math.sqrt(Math.pow(target.x - x, 2) + Math.pow(target.y - y, 2));

          if (dist < 10) { // 10% hit radius
              setConnectedIndices(prev => [...prev, nextIndex]);
              audioService.playMagic(); 
              
              if (nextIndex === currentShape.points.length - 1) {
                  setIsComplete(true);
                  audioService.playSuccess();
                  addStars(10);
              }
          }
      }
  };

  const onTouchMove = (e: React.TouchEvent) => {
      // Prevent default to stop scrolling while drawing
      // NOTE: Passive listeners in React can be tricky, but style touch-action: none handles the CSS side
      handleInteraction(e.touches[0].clientX, e.touches[0].clientY);
  };

  const onMouseMove = (e: React.MouseEvent) => {
      if (e.buttons === 1) {
        handleInteraction(e.clientX, e.clientY);
      }
  };

  const onMouseDown = (e: React.MouseEvent) => {
      handleInteraction(e.clientX, e.clientY);
  };

  const handleNext = () => {
      const nextLevel = level + 1;
      setLevel(nextLevel);
      loadNewShape(nextLevel);
  };

  return (
    <div 
        className="flex flex-col h-full bg-slate-900 relative font-fredoka overflow-hidden select-none touch-none"
        style={{ touchAction: 'none' }}
    >
        
        {/* Starry Background */}
        <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-800 via-slate-900 to-black">
             {[...Array(60)].map((_, i) => (
                 <div key={i} className="absolute bg-white rounded-full animate-pulse" style={{
                     top: `${Math.random() * 100}%`,
                     left: `${Math.random() * 100}%`,
                     width: `${Math.random() * 3}px`,
                     height: `${Math.random() * 3}px`,
                     opacity: Math.random() * 0.7 + 0.3,
                     animationDelay: `${Math.random() * 3}s`,
                     animationDuration: `${2 + Math.random() * 3}s`
                 }}></div>
             ))}
        </div>

        {/* Header */}
        <div className="relative z-20 p-4 flex justify-between items-center">
            <button onClick={onBack} className="text-indigo-200 font-bold hover:text-white transition-colors">← Back</button>
            <div className="bg-white/10 backdrop-blur-md px-4 py-1 rounded-full border border-white/20 text-indigo-100 font-bold shadow-lg flex items-center gap-2">
                <span>✨</span> Level {level}
            </div>
            <div className="w-10"></div>
        </div>

        {/* Game Area */}
        <div className="flex-1 flex flex-col items-center justify-center relative z-10 p-4">
            
            {/* Label */}
            {!loading && (
                <h2 className={`text-4xl text-white font-black mb-8 drop-shadow-[0_0_15px_rgba(255,255,255,0.6)] tracking-widest transition-opacity duration-500 ${isComplete ? 'opacity-100 scale-110' : 'opacity-80'}`}>
                    {currentShape.label}
                </h2>
            )}

            <div className="w-full max-w-sm aspect-square relative border-2 border-white/10 rounded-[40px] bg-white/5 backdrop-blur-sm shadow-2xl overflow-hidden flex items-center justify-center">
                
                {/* Loading State (Telescope / Scanning) */}
                {loading && (
                    <div className="flex flex-col items-center animate-pulse">
                        <div className="relative">
                             <span className="text-6xl block animate-bounce">🔭</span>
                             <svg className="animate-spin h-12 w-12 text-white absolute top-0 left-0 opacity-50" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                             </svg>
                        </div>
                        <p className="text-indigo-200 font-bold mt-4">Scanning the sky...</p>
                    </div>
                )}

                {/* Reveal Overlay */}
                {!loading && (
                    <div className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-1000 ${isComplete ? 'opacity-100 scale-100 z-50' : 'opacity-0 scale-50 z-0'}`}>
                        <div className="text-[150px] drop-shadow-[0_0_50px_rgba(255,255,255,0.5)] animate-bounce-slow">
                            {currentShape.icon}
                        </div>
                    </div>
                )}

                {!loading && (
                    <svg 
                        ref={svgRef}
                        viewBox="0 0 100 100" 
                        className="w-full h-full touch-none cursor-crosshair relative z-10"
                        style={{ touchAction: 'none' }}
                        onTouchMove={onTouchMove}
                        onTouchStart={onTouchMove}
                        onMouseMove={onMouseMove}
                        onMouseDown={onMouseDown}
                    >
                        <defs>
                            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                                <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                                <feMerge>
                                    <feMergeNode in="coloredBlur"/>
                                    <feMergeNode in="SourceGraphic"/>
                                </feMerge>
                            </filter>
                        </defs>

                        {/* Ghost Lines (Guide) */}
                        <polyline 
                            points={currentShape.points.map(p => `${p.x},${p.y}`).join(' ')}
                            fill="none"
                            stroke="white"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                            opacity="0.2"
                        />

                        {/* Traced Line */}
                        <polyline 
                            points={currentShape.points.slice(0, connectedIndices.length).map(p => `${p.x},${p.y}`).join(' ')}
                            fill="none"
                            stroke={currentShape.color}
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            filter="url(#glow)"
                            className="transition-all duration-300"
                        />

                        {/* Active Drag Line (Rubber band effect to cursor) */}
                        {!isComplete && cursorPos && (
                            <line 
                                x1={currentShape.points[connectedIndices[connectedIndices.length-1]].x}
                                y1={currentShape.points[connectedIndices[connectedIndices.length-1]].y}
                                x2={cursorPos.x}
                                y2={cursorPos.y}
                                stroke={currentShape.color}
                                strokeWidth="2"
                                strokeDasharray="2 2"
                                opacity="0.5"
                            />
                        )}

                        {/* Stars / Dots */}
                        {currentShape.points.map((p, i) => {
                            const isConnected = connectedIndices.includes(i);
                            const isNext = !isComplete && i === connectedIndices[connectedIndices.length - 1] + 1;
                            
                            return (
                                <g key={i}>
                                    {/* Glow effect for active/connected stars */}
                                    {(isConnected || isNext) && (
                                        <circle 
                                            cx={p.x} cy={p.y} r={8} 
                                            fill={currentShape.color} 
                                            opacity={0.3} 
                                            className={isNext ? "animate-ping" : ""}
                                        />
                                    )}
                                    
                                    {/* Core Star */}
                                    <circle 
                                        cx={p.x} 
                                        cy={p.y} 
                                        r={isConnected ? 4 : 3} 
                                        fill={isConnected ? "#FFF" : "#475569"} // Slate-600 inactive
                                        stroke={isConnected ? currentShape.color : "none"}
                                        strokeWidth="2"
                                        className="transition-all duration-300"
                                    />

                                    {/* Guide Hand for Next Dot */}
                                    {isNext && (
                                        <text x={p.x} y={p.y - 10} fontSize="8" textAnchor="middle" className="fill-white animate-bounce">👇</text>
                                    )}
                                </g>
                            );
                        })}
                    </svg>
                )}
            </div>

            {/* Zoey Avatar */}
            <div className="absolute bottom-4 right-4 transform scale-90 transition-all">
                <ZoeyAvatar mood={isComplete ? 'excited' : 'happy'} size="sm" />
                {!isComplete && !loading && (
                    <div className="absolute -top-8 -left-10 bg-white text-indigo-900 text-xs font-bold px-3 py-1 rounded-xl rounded-br-none animate-pulse">
                        Connect the stars!
                    </div>
                )}
            </div>

            {/* Next Level Button */}
            {isComplete && (
                <div className="absolute bottom-20 animate-slide-up z-50">
                    <button 
                        onClick={handleNext}
                        className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white text-xl font-black py-4 px-10 rounded-full shadow-[0_0_30px_rgba(251,191,36,0.6)] transform hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                    >
                        <span>Next Shape</span>
                        <span className="animate-spin-slow">🌟</span>
                    </button>
                </div>
            )}
        </div>
    </div>
  );
};

export default ConstellationTracer;
