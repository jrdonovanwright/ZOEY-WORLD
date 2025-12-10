import React, { useState, useEffect, useRef, useCallback } from 'react';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';

interface Gate {
  id: number;
  y: number;
  question: string;
  answers: number[]; 
  correctIndex: number;
  processed: boolean; 
}

interface Feedback {
  lane: number;
  type: 'correct' | 'wrong';
  correctLane: number;
}

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

const LANE_WIDTH_PERCENT = 33.33;
const PLAYER_Y_PERCENT = 80; 
const SPAWN_DISTANCE = 50; 

const MathRunner: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const HIGHSCORE_KEY = `ZOEY_RUNNER_HIGHSCORE_${userName}`;

  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [highScore, setHighScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [lane, setLane] = useState(1); 
  const [isMuted, setIsMuted] = useState(audioService.isMuted());
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [showLevelToast, setShowLevelToast] = useState(false);
  
  const stateRef = useRef({
    gates: [] as Gate[],
    speed: 0.2, 
    distanceTravelled: 0,
    lastSpawnDistance: 0,
    score: 0,
    level: 1,
    lives: 3,
    lane: 1,
    isPlaying: false,
    isPaused: false,
    lastTime: 0,
    cameraX: 0 
  });

  const groundRef = useRef<HTMLDivElement>(null);
  const horizonRef = useRef<HTMLDivElement>(null);
  const cloudsRef = useRef<HTMLDivElement>(null);
  const laneLinesRef = useRef<HTMLDivElement>(null);
  const bordersRef = useRef<HTMLDivElement>(null);

  const touchStartRef = useRef<{x: number, y: number, handled: boolean} | null>(null);
  const [renderGates, setRenderGates] = useState<Gate[]>([]);

  useEffect(() => {
      const saved = localStorage.getItem(HIGHSCORE_KEY);
      if (saved) setHighScore(parseInt(saved));
  }, [HIGHSCORE_KEY]);

  useEffect(() => {
    if (gameState === 'playing' && !isPaused) {
        audioService.startMusic();
    } else {
        audioService.stopMusic();
    }
    return () => {
        audioService.stopMusic();
    };
  }, [gameState, isPaused]);

  const toggleMute = () => {
      const muted = audioService.toggleMute();
      setIsMuted(muted);
  };

  const togglePause = useCallback(() => {
      if (gameState !== 'playing') return;

      if (stateRef.current.isPaused) {
          stateRef.current.isPaused = false;
          stateRef.current.lastTime = performance.now(); 
          setIsPaused(false);
          requestAnimationFrame(gameLoop);
      } else {
          stateRef.current.isPaused = true;
          setIsPaused(true);
      }
  }, [gameState]);

  const generateGate = (id: number): Gate => {
    const currentScore = stateRef.current.score;
    const currentLevel = stateRef.current.level;
    
    // Difficulty scales with Level (mostly) + Score
    let maxSum = 5;
    let allowSub = false;
    
    if (currentLevel > 1) maxSum = 10;
    if (currentLevel > 3) { maxSum = 15; allowSub = true; }
    if (currentLevel > 5) { maxSum = 20; }
    
    const op = (allowSub && Math.random() > 0.6) ? 'sub' : 'add';
    
    let a = 0, b = 0, ans = 0;
    let q = "";
    
    if (op === 'add') {
        ans = Math.floor(Math.random() * maxSum) + 1; 
        a = Math.floor(Math.random() * (ans + 1)); 
        b = ans - a;
        q = `${a} + ${b}`;
    } else {
        a = Math.floor(Math.random() * (maxSum - 1)) + 2;
        b = Math.floor(Math.random() * (a + 1)); 
        ans = a - b;
        q = `${a} - ${b}`;
    }
    
    const correctIndex = Math.floor(Math.random() * 3);
    const answers = [0, 0, 0];
    answers[correctIndex] = ans;
    
    for (let i = 0; i < 3; i++) {
      if (i !== correctIndex) {
        let wrong;
        let attempts = 0;
        do {
            const offset = Math.floor(Math.random() * 5) - 2; 
            wrong = ans + offset;
            if (wrong < 0) wrong = 0;
            attempts++;
        } while ((wrong === ans || answers.includes(wrong) || wrong < 0) && attempts < 10);
        
        if (wrong === ans || answers.includes(wrong) || wrong < 0) {
             wrong = ans + i + 1;
        }
        answers[i] = wrong;
      }
    }

    return { id, y: -20, question: q, answers, correctIndex, processed: false };
  };

  const startGame = () => {
    stateRef.current = {
      gates: [generateGate(1)],
      speed: 0.2, 
      distanceTravelled: 0,
      lastSpawnDistance: 0,
      score: 0,
      level: 1,
      lives: 3,
      lane: 1,
      isPlaying: true,
      isPaused: false,
      lastTime: performance.now(),
      cameraX: 0
    };
    setScore(0);
    setLevel(1);
    setLives(3);
    setLane(1);
    setFeedback(null);
    setIsPaused(false);
    setGameState('playing');
    setRenderGates(stateRef.current.gates);
    audioService.playClick();
    requestAnimationFrame(gameLoop);
  };

  const updateHighScore = (newScore: number) => {
      if (newScore > highScore) {
          setHighScore(newScore);
          localStorage.setItem(HIGHSCORE_KEY, newScore.toString());
      }
  };

  const gameLoop = (time: number) => {
    if (!stateRef.current.isPlaying || stateRef.current.isPaused) return;

    const dt = time - stateRef.current.lastTime; 
    stateRef.current.lastTime = time;

    const state = stateRef.current;
    
    state.gates.forEach(g => {
      g.y += state.speed;
    });

    state.gates = state.gates.filter(g => g.y < 120);

    state.gates.forEach(g => {
      if (!g.processed && g.y > PLAYER_Y_PERCENT - 5 && g.y < PLAYER_Y_PERCENT + 5) {
        g.processed = true;
        if (state.lane === g.correctIndex) {
          state.score += 1;
          
          // Level Up Logic (Every 5 gates)
          if (state.score % 5 === 0) {
              state.level += 1;
              setLevel(state.level);
              audioService.playMagic();
              setShowLevelToast(true);
              setTimeout(() => setShowLevelToast(false), 2000);

              // Speed bump on level
              if (state.speed < 0.45) state.speed += 0.02; 
          }

          audioService.playSuccess();
          setFeedback({ lane: state.lane, type: 'correct', correctLane: g.correctIndex });
        } else {
          state.lives -= 1;
          audioService.playError();
          setFeedback({ lane: state.lane, type: 'wrong', correctLane: g.correctIndex });
        }

        setTimeout(() => {
             if (stateRef.current.isPlaying) setFeedback(null);
        }, 600);
      }
    });

    state.distanceTravelled += state.speed;
    if (state.distanceTravelled - state.lastSpawnDistance > SPAWN_DISTANCE) {
      const nextId = state.gates.length > 0 ? state.gates[state.gates.length - 1].id + 1 : 1;
      state.gates.push(generateGate(nextId));
      state.lastSpawnDistance = state.distanceTravelled;
    }

    const targetCamX = (state.lane - 1) * 10; 
    state.cameraX += (targetCamX - state.cameraX) * 0.05;

    if (groundRef.current) groundRef.current.style.backgroundPositionY = `${state.distanceTravelled * 15}%`; 
    if (horizonRef.current) horizonRef.current.style.backgroundPositionX = `${(state.distanceTravelled * 1) - (state.cameraX * 0.5)}%`; 
    if (cloudsRef.current) cloudsRef.current.style.backgroundPositionX = `${-(state.distanceTravelled * 0.5) - (state.cameraX * 0.2)}%`; 
    if (laneLinesRef.current) laneLinesRef.current.style.backgroundPositionY = `${state.distanceTravelled * 15}%`;
    if (bordersRef.current) bordersRef.current.style.backgroundPositionY = `${state.distanceTravelled * 15}%`;

    setScore(state.score);
    setLives(state.lives);
    setRenderGates([...state.gates]); 

    if (state.lives <= 0) {
      state.isPlaying = false;
      setGameState('gameover');
      updateHighScore(state.score);
      addStars(state.score); 
    } else {
      requestAnimationFrame(gameLoop);
    }
  };

  const moveLane = useCallback((dir: 'left' | 'right') => {
    if (!stateRef.current.isPlaying || stateRef.current.isPaused) return;
    const current = stateRef.current.lane;
    let next = current;
    if (dir === 'left' && current > 0) next--;
    if (dir === 'right' && current < 2) next++;
    if (next !== current) {
      stateRef.current.lane = next;
      setLane(next);
      audioService.playClick();
    }
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') moveLane('left');
      if (e.key === 'ArrowRight') moveLane('right');
      if (e.key === ' ' || e.key === 'Escape') togglePause();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [moveLane, togglePause]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, handled: false };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!stateRef.current.isPlaying || stateRef.current.isPaused || !touchStartRef.current || touchStartRef.current.handled) return;
    if(e.cancelable) e.preventDefault();
    const currentX = e.touches[0].clientX;
    const diffX = currentX - touchStartRef.current.x;
    const SWIPE_THRESHOLD = 30; 
    if (Math.abs(diffX) > SWIPE_THRESHOLD) {
      if (diffX > 0) moveLane('right'); else moveLane('left');
      touchStartRef.current.handled = true; 
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!stateRef.current.isPlaying || stateRef.current.isPaused || !touchStartRef.current) return;
    if (!touchStartRef.current.handled) {
        const endX = e.changedTouches[0].clientX;
        const rect = e.currentTarget.getBoundingClientRect();
        const relativeX = endX - rect.left;
        if (relativeX < rect.width / 2) moveLane('left'); else moveLane('right');
    }
    touchStartRef.current = null;
  };

  return (
    <div className="h-full w-full bg-sky-300 relative overflow-hidden flex flex-col font-fredoka" style={{ touchAction: 'none' }}>
      
      {/* Background and Parallax (Same as before) */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-400 to-orange-200 z-0 overflow-hidden">
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-32 h-32 bg-yellow-400 rounded-full blur-xl opacity-80"></div>
        <div className="absolute top-12 left-1/2 -translate-x-1/2 w-24 h-24 bg-yellow-300 rounded-full shadow-lg"></div>
        <div ref={cloudsRef} className="absolute top-0 left-0 right-0 h-64 opacity-60" style={{ backgroundImage: `url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMjAwIDEwMCI+CiAgPHBhdGggZD0iTTE1MCw0MCBRMTY1LDI1IDE4MCw0MCBRMTkwLDQwIDE9MCw1MCBRMTkwLDYwIDE4MCw2MCBMMTUwLDYwIFExMzAsNjAgMTUwLDUwIFExMzAsMzUgMTUwLDQwIFoiIGZpbGw9IiNmZmYiIG9wYWNpdHk9IjAuOCIvPgogIDxwYXRoIGQ9Ik01MCw2MCBRNjUsNDUgODAsNjAgUTkwLDYwIDkwLDcwIFE5MCw4MCA4MCw4MCBMNTAsODAgUTMwLDgwIDMwLDcwIFEzMCw1NSA1MCw2MCBaIiBmaWxsPSIjZmZmIiBvcGFjaXR5PSIwLjgiLz4KPC9zdmc+")`, backgroundSize: '200px 100px', backgroundRepeat: 'repeat-x' }}></div>
      </div>
      <div ref={horizonRef} className="absolute top-[20%] left-0 right-0 h-32 z-0 opacity-80" style={{ backgroundImage: 'url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIj48cGF0aCBkPSJNNDAsMTAwIEw0NSw4MCBMNTAsMTAwIEw2MCw3MCBMNzAsMTAwIEw4MCw4NSBMOTAsMTAwIiBmaWxsPSIjQjQ1MzA5IiBvcGFjaXR5PSIwLjUiIC8+PC9zdmc+")', backgroundSize: '50% 100%', backgroundRepeat: 'repeat-x' }}></div>

      <div className="absolute top-[30%] bottom-0 left-0 right-0 z-0 perspective-1000 overflow-hidden">
         <div className="w-full h-full origin-top relative" style={{ transform: 'rotateX(20deg) scale(1.5)' }}>
            <div ref={groundRef} className="absolute inset-0 w-full h-full bg-[#E6D690]" style={{ backgroundImage: `linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.1) 100%), repeating-linear-gradient(0deg, transparent 0, transparent 40px, #D4C585 40px, #D4C585 42px)`, backgroundSize: '100% 100px', }}></div>
            <div className="absolute inset-0 flex max-w-[100%] mx-auto">
                <div className="flex-1 relative border-l-4 border-transparent"></div>
                <div className="flex-1 bg-black/5 relative border-l border-r border-transparent"></div>
                <div className="flex-1 relative border-r-4 border-transparent"></div>
            </div>
            <div className="absolute inset-0 flex max-w-[100%] mx-auto pointer-events-none z-20">
              {[0, 1, 2].map(i => {
                const isPlayerLane = feedback?.lane === i;
                const isCorrectLane = feedback?.correctLane === i;
                let bgClass = '';
                let icon = '';
                if (feedback) {
                    if (isPlayerLane && feedback.type === 'correct') { bgClass = 'bg-green-500/50 animate-pulse'; icon = '🌟'; } 
                    else if (isPlayerLane && feedback.type === 'wrong') { bgClass = 'bg-red-500/50 animate-pulse'; icon = '❌'; } 
                    else if (isCorrectLane && feedback.type === 'wrong') { bgClass = 'bg-green-400/40 animate-bounce'; icon = '✅'; }
                }
                return ( <div key={i} className={`flex-1 relative flex items-center justify-center transition-colors duration-300 ${bgClass}`}>{icon && <span className="text-5xl md:text-6xl drop-shadow-xl transform scale-y-150">{icon}</span>}</div> )
              })}
            </div>
            <div className="absolute inset-0 flex pointer-events-none z-10">
                 <div ref={bordersRef} className="absolute left-0 w-4 h-full bg-contain" style={{ backgroundImage: `url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMCAyMCIgcHJlc2VydmVBc3BlY3RSYXRpbz0ibm9uZSI+PHBhdGggZD0iTTAsMCBMMTAsMTAgTDAsMjAgWiIgZmlsbD0iIzhENjU0NCIgb3BhY2l0eT0iMC41Ii8+PC9zdmc+")`, backgroundSize: '20px 40px' }}></div>
                 <div ref={laneLinesRef} className="absolute left-1/3 w-2 h-full -ml-1" style={{ backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0.6) 50%, transparent 50%)`, backgroundSize: '100% 40px' }}></div>
                 <div className="absolute right-1/3 w-2 h-full -mr-1" style={{ backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0.6) 50%, transparent 50%)`, backgroundSize: '100% 40px', backgroundPositionY: laneLinesRef.current?.style.backgroundPositionY }}></div>
                 <div className="absolute right-0 w-4 h-full bg-contain transform scale-x-[-1]" style={{ backgroundImage: `url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMCAyMCIgcHJlc2VydmVBc3BlY3RSYXRpbz0ibm9uZSI+PHBhdGggZD0iTTAsMCBMMTAsMTAgTDAsMjAgWiIgZmlsbD0iIzhENjU0NCIgb3BhY2l0eT0iMC41Ii8+PC9zdmc+")`, backgroundSize: '20px 40px', backgroundPositionY: bordersRef.current?.style.backgroundPositionY }}></div>
            </div>
            <MovingElement className="absolute left-1/3 w-2 h-full -ml-1" distance={stateRef.current.distanceTravelled} />
            <MovingElement className="absolute right-1/3 w-2 h-full -mr-1" distance={stateRef.current.distanceTravelled} />
            <MovingElement className="absolute right-0 w-4 h-full transform scale-x-[-1]" distance={stateRef.current.distanceTravelled} isBorder />
         </div>
      </div>

      <div className="absolute inset-0 pointer-events-none z-20 opacity-20 bg-[radial-gradient(circle,transparent_60%,#000_120%)]"></div>

      {/* HUD */}
      <div className="relative z-50 flex justify-between p-4 text-white drop-shadow-md items-start">
        <div className="flex flex-col gap-2">
             <button onClick={() => { stateRef.current.isPlaying = false; onBack(); }} className="bg-black/20 p-2 w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center hover:bg-black/30 transition-colors">❌</button>
             {gameState === 'playing' && ( <button onClick={togglePause} className="bg-black/20 p-2 w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center hover:bg-black/30 transition-colors">{isPaused ? '▶️' : '⏸️'}</button> )}
             <button onClick={toggleMute} className="bg-black/20 p-2 w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center hover:bg-black/30 transition-colors">{isMuted ? '🔇' : '🔊'}</button>
        </div>
        <div className="text-right">
             <div className="text-2xl font-black drop-shadow-lg mt-1">{score} pts</div>
             <div className="text-xs font-bold opacity-80">Level {level}</div>
        </div>
        <div className="flex gap-1 text-2xl drop-shadow-lg mt-1">{[...Array(3)].map((_, i) => ( <span key={i}>{i < lives ? '❤️' : '🖤'}</span> ))}</div>
      </div>

      {/* Level Up Toast */}
      {showLevelToast && (
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 z-50 animate-bounce">
              <div className="bg-yellow-400 border-4 border-white px-8 py-4 rounded-full shadow-2xl">
                  <span className="text-4xl font-black text-orange-900 uppercase">Level {level}</span>
              </div>
          </div>
      )}

      {/* Current Question */}
      <div className="absolute top-16 left-0 right-0 z-40 flex justify-center pointer-events-none">
          {renderGates.find(g => !g.processed && g.y > 0 && g.y < PLAYER_Y_PERCENT) && (
             <div className="bg-white/90 border-4 border-orange-500 px-6 py-2 rounded-full shadow-xl animate-bounce-slow">
                <span className="text-3xl font-black text-orange-900">
                  {renderGates.find(g => !g.processed && g.y > 0 && g.y < PLAYER_Y_PERCENT)?.question} = ?
                </span>
             </div>
          )}
      </div>

      {/* Game Area & Entities */}
      <div className="absolute inset-0 z-10 overflow-hidden pointer-events-none">
        {renderGates.map(gate => (
          <div key={gate.id} className="absolute w-full flex h-20 items-center" style={{ top: `${gate.y}%` }}>
             {gate.answers.map((ans, idx) => (
                <div key={idx} className="flex-1 flex justify-center relative">
                   <div className={`w-20 h-20 ${gate.processed && idx === gate.correctIndex ? 'scale-0 transition-transform' : ''}`}>
                      <div className="w-full h-full bg-stone-300 rounded-lg border-b-8 border-stone-500 shadow-lg flex items-center justify-center transform hover:scale-105">
                          <span className="text-2xl font-black text-stone-700">{ans}</span>
                      </div>
                      <div className="absolute -bottom-2 left-2 right-2 h-2 bg-black/20 rounded-full filter blur-sm"></div>
                   </div>
                </div>
             ))}
          </div>
        ))}
        <div className="absolute transition-all duration-200 ease-out flex justify-center" style={{ top: `${PLAYER_Y_PERCENT}%`, left: `${lane * LANE_WIDTH_PERCENT}%`, width: `${LANE_WIDTH_PERCENT}%` }}>
            <div className="transform -translate-y-1/2 scale-75">
                <ZoeyAvatar mood={lives < 3 ? 'surprised' : 'excited'} size="sm" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-4 bg-black/20 rounded-full blur-md animate-pulse"></div>
            </div>
        </div>
      </div>

      {gameState === 'playing' && !isPaused && ( <div className="absolute inset-0 z-30 outline-none" style={{ touchAction: 'none' }} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onMouseDown={(e) => { const rect = e.currentTarget.getBoundingClientRect(); if (e.clientX - rect.left < rect.width / 2) moveLane('left'); else moveLane('right'); }} /> )}

      {isPaused && (
          <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex flex-col items-center justify-center">
              <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-xs text-center border-4 border-orange-400 animate-bounce-slow">
                  <h2 className="text-4xl font-black text-orange-800 mb-6">PAUSED</h2>
                  <div className="flex flex-col gap-4">
                      <button onClick={togglePause} className="bg-green-500 hover:bg-green-400 text-white text-xl font-black py-4 rounded-xl shadow-lg active:translate-y-1">Resume ▶️</button>
                      <button onClick={() => { stateRef.current.isPlaying = false; onBack(); }} className="bg-red-500 hover:bg-red-400 text-white text-xl font-black py-4 rounded-xl shadow-lg active:translate-y-1">Quit ❌</button>
                  </div>
              </div>
          </div>
      )}

      {gameState !== 'playing' && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-8 text-center shadow-2xl max-w-sm w-full border-4 border-yellow-400">
                <div className="text-6xl mb-4">🐆</div>
                <h2 className="text-3xl font-black text-orange-900 mb-2">{gameState === 'start' ? 'Savannah Sprint' : 'Great Run!'}</h2>
                {gameState === 'gameover' && (
                    <div className="mb-6">
                        <p className="text-xl text-gray-600 font-bold">Score: {score} Stars</p>
                        {score >= highScore && score > 0 && <p className="text-yellow-600 font-black text-sm mt-1">New High Score! 🏆</p>}
                    </div>
                )}
                <button onClick={startGame} className="w-full bg-green-500 hover:bg-green-400 text-white text-xl font-black py-4 rounded-2xl shadow-[0_4px_0_rgb(21,128,61)] active:translate-y-1 active:shadow-none transition-all">{gameState === 'start' ? 'Run!' : 'Run Again'}</button>
            </div>
        </div>
      )}
    </div>
  );
};

const MovingElement: React.FC<{ className: string, distance: number, isBorder?: boolean }> = ({ className, distance, isBorder }) => {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => { if (ref.current) ref.current.style.backgroundPositionY = `${distance * 15}%`; }); 
    return ( <div ref={ref} className={className} style={{ backgroundImage: isBorder ? `url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMCAyMCIgcHJlc2VydmVBc3BlY3RSYXRpbz0ibm9uZSI+PHBhdGggZD0iTTAsMCBMMTAsMTAgTDAsMjAgWiIgZmlsbD0iIzhENjU0NCIgb3BhY2l0eT0iMC41Ii8+PC9zdmc+")` : `linear-gradient(to bottom, rgba(255,255,255,0.6) 50%, transparent 50%)`, backgroundSize: isBorder ? '20px 40px' : '100% 40px' }} /> );
}

export default MathRunner;