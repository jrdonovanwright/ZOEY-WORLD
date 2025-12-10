
import React, { useState, useEffect, useRef } from 'react';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';
import { getPreferredVoice } from '../services/settingsService';
import { generatePhonicsMatch } from '../services/geminiService';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

interface Bubble {
  id: number;
  char: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  speed: number;
  wobbleOffset: number; // Random starting phase for sine wave
  colorClass: string; // varied colors
  scale: number; // slight size variance
}

const BUBBLE_COLORS = [
  'from-blue-300/90 to-purple-500/90 border-blue-200',
  'from-pink-300/90 to-rose-500/90 border-pink-200',
  'from-green-300/90 to-emerald-500/90 border-green-200',
  'from-amber-200/90 to-orange-400/90 border-amber-100',
  'from-cyan-300/90 to-blue-500/90 border-cyan-200',
];

const PhonicsPot: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const LEVEL_KEY = `ZOEY_PHONICS_LEVEL_${userName}`;
  
  const [level, setLevel] = useState(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });
  
  const [currentWordObj, setCurrentWordObj] = useState<{word: string, emoji: string} | null>(null);
  const [foundLetters, setFoundLetters] = useState<string[]>([]);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [gameStatus, setGameStatus] = useState<'loading' | 'playing' | 'win'>('loading');
  
  const animationRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);

  // Refs for loop access to avoid stale closures
  const gameStatusRef = useRef(gameStatus);
  const currentWordObjRef = useRef(currentWordObj);
  const levelRef = useRef(level);

  useEffect(() => {
      gameStatusRef.current = gameStatus;
  }, [gameStatus]);

  useEffect(() => {
      currentWordObjRef.current = currentWordObj;
  }, [currentWordObj]);

  useEffect(() => {
      levelRef.current = level;
  }, [level]);

  useEffect(() => {
      localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  useEffect(() => {
    startRound();
    return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speak = (text: string) => {
      if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          const v = getPreferredVoice();
          if (v) u.voice = v;
          u.rate = 1.0;
          window.speechSynthesis.speak(u);
      }
  };

  const getDifficulty = () => {
      if (level <= 2) return 'easy';
      if (level <= 5) return 'medium';
      return 'hard';
  };

  const startRound = async () => {
      setGameStatus('loading');
      setBubbles([]);
      setFoundLetters([]);
      
      try {
          const diff = getDifficulty();
          const data = await generatePhonicsMatch(diff);
          setCurrentWordObj(data);
          setGameStatus('playing');
          speak(`Level ${level}. Let's cook the word... ${data.word}`);
          
          // Start loop
          if (animationRef.current) cancelAnimationFrame(animationRef.current);
          animationRef.current = requestAnimationFrame(updateBubbles);
      } catch (e) {
          console.error(e);
          // Fallback
          const fallback = { word: 'CAT', emoji: '🐱' };
          setCurrentWordObj(fallback);
          setGameStatus('playing');
          animationRef.current = requestAnimationFrame(updateBubbles);
      }
  };

  const updateBubbles = () => {
      frameCountRef.current++;

      setBubbles(prev => {
          // Move bubbles up & wobble side-to-side
          return prev.map(b => {
               const wobble = Math.sin((b.y / 10) + b.wobbleOffset) * 0.3; 
               return { 
                 ...b, 
                 y: b.y - b.speed,
                 x: b.x + wobble 
               };
          }).filter(b => b.y > -20); // Allow to go fully off screen before removing
      });

      // Spawn logic: 
      const currentLevel = levelRef.current;
      const currentWord = currentWordObjRef.current;

      const spawnChance = Math.min(0.1, 0.06 + (currentLevel * 0.005));
      
      if (Math.random() < spawnChance && currentWord) {
          const targetChars = currentWord.word.split('');
          // Pick a random char from target or random alphabet
          const baseChance = Math.max(0.3, 0.6 - (currentLevel * 0.05));
          let char = '';
          
          if (Math.random() < baseChance) {
               char = targetChars[Math.floor(Math.random() * targetChars.length)];
          } else {
               const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
               char = alphabet[Math.floor(Math.random() * alphabet.length)];
          }

          const id = Date.now() + Math.random();
          const x = 10 + Math.random() * 80; // 10% to 90% width
          
          // Progressive speed increases with level
          const levelSpeedBoost = (currentLevel - 1) * 0.05;
          const speed = 0.15 + levelSpeedBoost + Math.random() * 0.25; 

          const wobbleOffset = Math.random() * Math.PI * 2;
          const colorClass = BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
          
          // Bubbles get slightly smaller at higher levels to increase precision challenge
          const sizeBase = Math.max(0.7, 1.0 - (currentLevel * 0.05)); 
          const scale = sizeBase + Math.random() * 0.3;

          setBubbles(prev => [...prev, { id, char, x, y: 110, speed, wobbleOffset, colorClass, scale }]);
      }

      if (gameStatusRef.current !== 'win') {
        animationRef.current = requestAnimationFrame(updateBubbles);
      }
  };

  const handlePop = (bubble: Bubble) => {
      if (!currentWordObj) return;

      audioService.playPop();
      
      // Remove bubble
      setBubbles(prev => prev.filter(b => b.id !== bubble.id));

      const nextNeededIndex = foundLetters.length;
      const nextNeededChar = currentWordObj.word[nextNeededIndex];

      if (bubble.char === nextNeededChar) {
          const newFound = [...foundLetters, bubble.char];
          setFoundLetters(newFound);
          speak(bubble.char); // Speak letter name

          if (newFound.length === currentWordObj.word.length) {
              setGameStatus('win');
              audioService.playSuccess();
              speak(`We cooked ${currentWordObj.word}! Yummy!`);
              addStars(5);
              
              // Level Up Logic
              setLevel(prev => prev + 1);
              
              setTimeout(startRound, 3500);
          }
      } else {
          // Incorrect bubble
          audioService.playClick(); // Neutral sound, not error, to keep it fun
      }
  };

  return (
    <div 
      className="flex flex-col h-full bg-slate-900 relative overflow-hidden font-fredoka select-none touch-none"
    >
       {/* Background Gradient */}
       <div className="absolute inset-0 bg-gradient-to-b from-slate-900 to-slate-800 z-0"></div>
       
       {/* Floating Particles (Magic Dust) */}
       <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
          {[...Array(10)].map((_, i) => (
              <div key={i} className="absolute w-2 h-2 bg-white rounded-full animate-pulse" style={{
                  top: `${Math.random() * 100}%`, left: `${Math.random() * 100}%`, animationDelay: `${Math.random()}s`
              }}></div>
          ))}
       </div>

       {/* Header */}
       <div className="relative z-30 p-4 flex justify-between items-center">
            <button onClick={onBack} className="bg-white/20 hover:bg-white/30 p-2 rounded-full text-white transition-colors">← Back</button>
            <div className="bg-white/10 backdrop-blur-md px-6 py-2 rounded-full border border-white/20 text-white font-bold shadow-lg flex items-center gap-2">
                <span>🥣</span> Level {level}
            </div>
            <div className="w-10"></div>
       </div>

       {/* Pot / Cauldron Area */}
       <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[120%] max-w-md h-48 bg-slate-800 rounded-t-[0] rounded-b-[100px] z-20 mb-[-20px] shadow-2xl border-t-0 border-8 border-slate-700 flex justify-center items-start pt-10 overflow-hidden">
            {/* Liquid Glow Inside Pot */}
            <div className="absolute top-0 left-0 right-0 h-12 bg-green-500/20 blur-xl animate-pulse"></div>
       </div>
       
       {/* Pot Rim (Liquid Surface) */}
       <div className="absolute bottom-[140px] left-1/2 -translate-x-1/2 w-[90%] max-w-sm h-16 bg-green-500 rounded-[50%] blur-[2px] opacity-90 animate-pulse z-10 shadow-[0_0_30px_#22c55e]"></div>

       {/* Word Display Board */}
       {currentWordObj && (
           <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40 bg-slate-900/90 backdrop-blur-xl px-6 py-3 rounded-2xl border-2 border-white/20 shadow-2xl flex gap-3 transform hover:scale-105 transition-transform">
                 {currentWordObj.word.split('').map((char, i) => (
                     <div key={i} className={`w-12 h-14 rounded-xl flex items-center justify-center text-3xl font-black shadow-inner transition-all duration-300 ${i < foundLetters.length ? 'bg-green-500 text-white scale-110 -translate-y-2 border-b-4 border-green-700' : 'bg-slate-700 text-white/20 border-b-4 border-slate-800'}`}>
                         {i < foundLetters.length ? char : '?'}
                     </div>
                 ))}
           </div>
       )}

       {/* Target Emoji (Floating above pot) */}
       {currentWordObj && (
           <div className="absolute top-24 left-1/2 -translate-x-1/2 text-9xl drop-shadow-[0_0_30px_rgba(255,255,255,0.4)] animate-bob z-10 filter brightness-110">
               {currentWordObj.emoji}
           </div>
       )}

       {/* Bubbles Layer */}
       <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
           {bubbles.map(b => (
               <button
                  key={b.id}
                  onPointerDown={(e) => {
                      e.preventDefault(); // Prevent bubbling issues and screen drag
                      handlePop(b);
                  }}
                  // Large touch target
                  className={`absolute rounded-full bg-gradient-to-br backdrop-blur-sm border-2 flex items-center justify-center text-white shadow-[0_0_20px_rgba(255,255,255,0.3)] cursor-pointer pointer-events-auto transition-transform active:scale-150 hover:brightness-125 ${b.colorClass} touch-manipulation`}
                  style={{ 
                      left: `${b.x}%`, 
                      top: `${b.y}%`,
                      width: `${60 * b.scale}px`,
                      height: `${60 * b.scale}px`,
                      fontSize: `${28 * b.scale}px`,
                      fontWeight: 900,
                  }}
               >
                   <div className={`absolute inset-0 rounded-full bg-gradient-to-br ${b.colorClass} opacity-80`}></div>
                   <span className="relative z-10 drop-shadow-md">{b.char}</span>
                   
                   {/* Bubble Highlight/Shine */}
                   <div className="absolute top-[15%] left-[15%] w-[25%] h-[15%] bg-white rounded-[100%] opacity-60 rotate-[-45deg]"></div>
                   <div className="absolute bottom-[15%] right-[15%] w-[10%] h-[10%] bg-white rounded-full opacity-40"></div>
               </button>
           ))}
       </div>

       {/* Zoey Chef */}
       <div className="absolute bottom-24 right-4 z-30 transform scale-75 origin-bottom-right filter drop-shadow-2xl">
           <ZoeyAvatar mood={gameStatus === 'win' ? 'excited' : 'happy'} size="sm" />
       </div>
       
       {/* Level Up indicator */}
       {gameStatus === 'win' && (
           <div className="absolute top-1/3 left-1/2 -translate-x-1/2 z-50 animate-bounce text-yellow-300 text-2xl font-black drop-shadow-lg">
               Level Up! ⬆️
           </div>
       )}
       
       {gameStatus === 'loading' && (
           <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm z-50">
               <div className="bg-slate-800 p-6 rounded-2xl flex flex-col items-center shadow-xl border border-slate-600">
                   <svg className="animate-spin h-10 w-10 text-green-400 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                       <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                       <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                   </svg>
                   <div className="animate-pulse text-white font-bold text-xl">Cooking up words...</div>
               </div>
           </div>
       )}

    </div>
  );
};

export default PhonicsPot;
