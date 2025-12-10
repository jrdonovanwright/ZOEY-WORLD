
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

interface Popup {
  id: number;
  text: string;
  color: string;
  x: number; // % position
  y: number; // % position
}

const DRUMS = [
  { id: 0, color: '#EF5350', sound: 'bass', label: 'Bass' },
  { id: 1, color: '#FFEE58', sound: 'tone', label: 'Tone' },
  { id: 2, color: '#66BB6A', sound: 'slap', label: 'Slap' },
  { id: 3, color: '#42A5F5', sound: 'rim', label: 'Rim' },
] as const;

const DrumCircle: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const LEVEL_KEY = `ZOEY_DRUM_LEVEL_${userName}`;

  const [sequence, setSequence] = useState<number[]>([]);
  const [playerInput, setPlayerInput] = useState<number[]>([]);
  const [isPlayingSequence, setIsPlayingSequence] = useState(false);
  const [activeDrum, setActiveDrum] = useState<number | null>(null);
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover' | 'success'>('start');
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });
  const [streak, setStreak] = useState(0);
  const [tempo, setTempo] = useState(1000); // 1s delay (Slower start for K-1)
  const [message, setMessage] = useState("Watch Zoey Play!");
  const [popups, setPopups] = useState<Popup[]>([]);

  const lastTapTimeRef = useRef<number>(0);
  
  useEffect(() => {
      localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  // Helpers
  const playDrum = useCallback((index: number) => {
    const drum = DRUMS[index];
    audioService.playDrum(drum.sound as any);
    setActiveDrum(index);
    setTimeout(() => setActiveDrum(null), 200);
  }, []);

  const addPopup = (text: string, color: string) => {
      const id = Date.now() + Math.random();
      const x = 30 + Math.random() * 40; 
      setPopups(prev => [...prev, { id, text, color, x, y: 40 }]);
      setTimeout(() => {
          setPopups(prev => prev.filter(p => p.id !== id));
      }, 1000);
  };

  const startRound = useCallback((currentSeq: number[], currentTempo?: number) => {
    setPlayerInput([]);
    setGameState('playing');
    setIsPlayingSequence(true);
    
    const speed = currentTempo || tempo;
    setMessage(currentSeq.length === 0 ? "Watch closely!" : `Level ${level}: Listen...`);

    // Add one new step
    const nextStep = Math.floor(Math.random() * 4);
    const newSeq = [...currentSeq, nextStep];
    setSequence(newSeq);

    // Play sequence
    let delay = 600; // Initial pause before starting
    newSeq.forEach((drumIdx, i) => {
      setTimeout(() => {
        playDrum(drumIdx);
        // If last note
        if (i === newSeq.length - 1) {
            setTimeout(() => {
                setIsPlayingSequence(false);
                setMessage("Your turn!");
                lastTapTimeRef.current = 0; 
            }, speed); // Wait one beat before turn starts
        }
      }, delay);
      delay += speed; 
    });
  }, [playDrum, level, tempo]);

  const startGame = () => {
    setScore(0);
    setStreak(0);
    setTempo(1000); // Reset to slow tempo
    setSequence([]);
    setPopups([]);
    audioService.playClick();
    startRound([], 1000);
  };

  const handleDrumTap = (index: number) => {
    if (isPlayingSequence || gameState !== 'playing') return;

    const now = Date.now();
    playDrum(index);
    
    // --- TIMING SCORING ---
    // Timing scoring is very lenient for K-1
    if (playerInput.length > 0 && lastTapTimeRef.current > 0) {
        setScore(s => s + 1); // Just award points for hitting correct drum
        setStreak(s => s + 1);
        addPopup("Good!", "text-blue-600");
    } else {
        // First hit
    }
    lastTapTimeRef.current = now;

    // --- LOGIC ---
    const newInput = [...playerInput, index];
    setPlayerInput(newInput);

    const currentStepIndex = newInput.length - 1;
    
    if (newInput[currentStepIndex] !== sequence[currentStepIndex]) {
        // WRONG DRUM
        setGameState('gameover');
        audioService.playError();
        setMessage("Oops! Wrong drum!");
        setStreak(0);
    } else {
        // CORRECT DRUM
        if (newInput.length === sequence.length) {
            // Round Complete
            const bonus = Math.ceil(streak / 2);
            setScore(s => s + 10 + bonus);
            setGameState('success');
            audioService.playSuccess();
            addStars(5);
            
            let nextTempo = tempo;
            let nextLevel = level;

            // Increase difficulty every 2 rounds
            if (sequence.length % 2 === 0) {
                nextLevel = level + 1;
                setLevel(l => l + 1);
                
                // Very gradual speed increase
                nextTempo = Math.max(500, Math.floor(tempo * 0.95));
                setTempo(nextTempo);
                
                setMessage(`Level ${nextLevel}!`);
                audioService.playMagic();
                addPopup("LEVEL UP!", "text-orange-500");
            } else {
                setMessage("Great Job!");
            }
            
            setTimeout(() => {
                startRound(sequence, nextTempo);
            }, 1500);
        }
    }
  };

  const getMood = () => {
    if (gameState === 'gameover') return 'sad';
    if (gameState === 'success') return 'excited';
    if (isPlayingSequence) return 'speaking';
    if (streak > 3) return 'excited';
    return 'happy';
  };

  return (
    <div 
      className={`flex flex-col h-full relative overflow-hidden font-fredoka transition-colors duration-500 ${streak > 5 ? 'bg-orange-50' : 'bg-stone-100'}`}
      style={{ touchAction: 'none' }}
    >
      
      {/* Metronome Pulse Background */}
      {isPlayingSequence && (
          <div className="absolute inset-0 bg-black/5 animate-pulse pointer-events-none" style={{ animationDuration: `${tempo}ms` }}></div>
      )}

      {/* Streak Fire Effect */}
      {streak > 3 && (
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-orange-500/20 to-transparent pointer-events-none z-0 animate-pulse"></div>
      )}

      {/* Header */}
      <div className="relative z-20 p-4 flex items-center justify-between">
        <button onClick={onBack} className="bg-white/50 p-2 rounded-full backdrop-blur-sm hover:bg-white/80 transition-colors">← Back</button>
        <div className="flex gap-2">
            <div className="bg-white px-4 py-2 rounded-full shadow-sm border border-orange-200 font-bold text-orange-800 flex gap-2">
                <span>🥁</span> {score}
            </div>
            <div className="bg-white px-4 py-2 rounded-full shadow-sm border border-blue-200 font-bold text-blue-800 flex gap-2">
                <span>🚀</span> Lvl {level}
            </div>
        </div>
        <div className="w-8"></div>
      </div>

      {/* Game Area */}
      <div className="flex-1 flex flex-col items-center justify-center relative z-10">
        
        {/* Popups Overlay */}
        <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden">
             {popups.map(p => (
                 <div 
                    key={p.id}
                    className={`absolute font-black text-3xl ${p.color} drop-shadow-lg animate-float-up`}
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                 >
                     {p.text}
                 </div>
             ))}
        </div>
        
        {/* Zoey */}
        <div className="mb-6 transform scale-110 relative z-10 transition-all duration-300">
             <ZoeyAvatar mood={getMood()} size="md" />
             {/* Speech Bubble */}
             {gameState !== 'start' && (
                 <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white px-4 py-2 rounded-xl rounded-b-none shadow-md whitespace-nowrap animate-fade-in-up border-2 border-orange-100 transition-all z-50">
                     <p className="text-orange-900 font-bold">{message}</p>
                 </div>
             )}
        </div>

        {/* Start Screen */}
        {gameState === 'start' ? (
             <div className="bg-white/90 backdrop-blur p-8 rounded-3xl shadow-xl border-4 border-orange-300 text-center max-w-xs animate-bounce-slow z-20">
                 <h2 className="text-3xl font-black text-orange-800 mb-2">Drum Circle</h2>
                 <p className="text-gray-600 mb-6 font-bold">Match Zoey's rhythm. Listen carefully!</p>
                 <button 
                    onClick={startGame}
                    className="bg-green-500 hover:bg-green-400 text-white text-xl font-black py-4 px-8 rounded-2xl shadow-[0_6px_0_rgb(21,128,61)] active:translate-y-1 active:shadow-none transition-all w-full"
                 >
                    Let's Jam! 🎵
                 </button>
             </div>
        ) : (
            /* Authentic Drum Grid */
            <div className="grid grid-cols-2 gap-6 p-4 relative">
                {DRUMS.map((drum) => {
                    const isActive = activeDrum === drum.id;
                    return (
                        <div
                            key={drum.id}
                            onPointerDown={(e) => {
                                e.preventDefault(); // Prevent scroll/mouse behaviors
                                handleDrumTap(drum.id);
                            }}
                            className={`
                                w-36 h-36 relative rounded-full transition-transform duration-75 select-none touch-manipulation
                                ${isActive ? 'scale-95 translate-y-2' : 'hover:scale-105'}
                                ${isPlayingSequence ? 'cursor-default' : 'cursor-pointer active:scale-95 active:translate-y-2'}
                            `}
                            aria-label={drum.label}
                        >
                            {/* Drum Shadow */}
                            <div className="absolute inset-x-4 bottom-0 h-4 bg-black/30 rounded-full blur-md translate-y-2"></div>

                            {/* Drum Body (Wood) */}
                            <div className="absolute inset-0 rounded-full bg-[#5D4037] shadow-xl overflow-hidden border-b-8 border-[#3E2723]">
                                {/* Wood Texture */}
                                <div className="absolute inset-0 opacity-20" style={{
                                    backgroundImage: `repeating-linear-gradient(45deg, transparent, transparent 10px, #3E2723 10px, #3E2723 12px)`
                                }}></div>
                            </div>

                            {/* Drum Head (Skin) */}
                            <div className="absolute top-1 left-1 right-1 bottom-3 rounded-full bg-[#D7CCC8] flex items-center justify-center shadow-inner overflow-hidden">
                                {/* Skin Texture */}
                                <div className="absolute inset-0 opacity-30" style={{
                                    backgroundImage: `radial-gradient(#A1887F 1px, transparent 1px)`,
                                    backgroundSize: '8px 8px'
                                }}></div>
                                
                                {/* Color Accent Ring */}
                                <div className="absolute inset-2 rounded-full border-4 opacity-30" style={{ borderColor: drum.color }}></div>
                                
                                {/* Icon/Label */}
                                <span className={`text-3xl filter drop-shadow-md transition-opacity ${isActive ? 'opacity-100 scale-125' : 'opacity-60'}`} style={{ color: drum.color }}>
                                    {drum.id === 0 ? '🔴' : drum.id === 1 ? '🟡' : drum.id === 2 ? '🟢' : '🔵'}
                                </span>

                                {/* Ripple Animation on Hit */}
                                {isActive && (
                                    <span className="absolute inset-0 rounded-full border-8 border-white opacity-50 animate-ping"></span>
                                )}
                            </div>

                            {/* Ropes (Rim detail) */}
                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none">
                                <circle cx="50" cy="50" r="48" fill="none" stroke="#3E2723" strokeWidth="2" strokeDasharray="4 4" />
                            </svg>
                        </div>
                    );
                })}
            </div>
        )}
        
        {/* Game Over Overlay */}
        {gameState === 'gameover' && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                <div className="bg-white p-8 rounded-3xl text-center shadow-2xl animate-bounce border-4 border-red-400">
                    <div className="text-6xl mb-2">🙊</div>
                    <h3 className="text-2xl font-black text-red-800 mb-2">Rhythm broken!</h3>
                    <p className="text-gray-600 font-bold mb-6">You reached Level {level}!</p>
                    <button 
                        onClick={startGame}
                        className="bg-yellow-400 hover:bg-yellow-300 text-yellow-900 text-lg font-black py-3 px-6 rounded-xl shadow-[0_4px_0_rgb(202,138,4)] active:translate-y-1 active:shadow-none transition-all"
                    >
                        Try Again 🥁
                    </button>
                </div>
            </div>
        )}

      </div>
      
      {/* Styles for popup animation */}
      <style>{`
        @keyframes floatUp {
            0% { transform: translateY(0) scale(1); opacity: 1; }
            100% { transform: translateY(-60px) scale(1.3); opacity: 0; }
        }
        .animate-float-up {
            animation: floatUp 0.8s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default DrumCircle;
