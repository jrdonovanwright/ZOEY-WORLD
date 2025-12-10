
import React, { useState, useEffect, useCallback } from 'react';
import { generateSightWordRound } from '../services/geminiService';
import { getPreferredVoice } from '../services/settingsService';
import { WordRound } from '../types';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

// Sub-component for the blooming animation
const BloomFlower: React.FC<{ word: string }> = ({ word }) => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        // Trigger animation frame shortly after mount to ensure transition occurs
        const t = setTimeout(() => setMounted(true), 50);
        return () => clearTimeout(t);
    }, []);

    return (
        <div 
            className={`absolute -top-4 transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-bottom ${mounted ? 'scale-100 rotate-0 opacity-100 translate-y-0' : 'scale-0 -rotate-45 opacity-0 translate-y-4'}`}
        >
            <span className="text-4xl drop-shadow-lg block">🌸</span>
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-black text-white bg-green-700 px-1 rounded shadow whitespace-nowrap border border-white/20">{word}</span>
        </div>
    );
};

const WordGarden: React.FC<Props> = ({ userName, onBack, addStars }) => {
  // User-scoped keys
  const FLOWERS_KEY = `ZOEY_GARDEN_FLOWERS_${userName}`;
  const ROUND_KEY = `ZOEY_GARDEN_ROUND_${userName}`;
  const LEVEL_KEY = `ZOEY_GARDEN_LEVEL_${userName}`;

  // Lazy Init from LocalStorage
  const [collectedFlowers, setCollectedFlowers] = useState<string[]>(() => {
    try {
        const saved = localStorage.getItem(FLOWERS_KEY);
        return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });

  const [round, setRound] = useState<WordRound | null>(() => {
    try {
        const saved = localStorage.getItem(ROUND_KEY);
        return saved ? JSON.parse(saved) : null;
    } catch (e) { return null; }
  });

  const [level, setLevel] = useState(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });

  // If we restored a round, we aren't loading
  const [loading, setLoading] = useState(!round);
  
  // Restore options if round exists
  const [options, setOptions] = useState<string[]>(() => {
      if (round) {
          return [round.targetWord, ...round.distractors].sort(() => Math.random() - 0.5);
      }
      return [];
  });

  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showWin, setShowWin] = useState(false);

  // --- Persistence Effects ---
  useEffect(() => {
      localStorage.setItem(FLOWERS_KEY, JSON.stringify(collectedFlowers));
  }, [collectedFlowers, FLOWERS_KEY]);

  useEffect(() => {
      if (round) {
          localStorage.setItem(ROUND_KEY, JSON.stringify(round));
      } else {
          localStorage.removeItem(ROUND_KEY);
      }
  }, [round, ROUND_KEY]);

  useEffect(() => {
      localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  // --- TTS Helper (Simple) ---
  const speakSimple = useCallback((text: string, rate: number = 0.9) => {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = rate;
        utterance.pitch = 1.1;
        
        const preferredVoice = getPreferredVoice();
        if (preferredVoice) utterance.voice = preferredVoice;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
    }
  }, []);

  const loadRound = useCallback(async () => {
    if (collectedFlowers.length >= 5) return; // Stop loading if win state is active

    setLoading(true);
    setSelectedWord(null);
    setIsCorrect(null);
    
    // Determine difficulty based on accumulated levels (gardens completed)
    let difficulty: 'easy' | 'medium' | 'hard' = 'easy';
    if (level > 2) difficulty = 'medium';
    if (level > 5) difficulty = 'hard';

    try {
      const data = await generateSightWordRound(difficulty);
      setRound(data);
      // Shuffle target and distractors
      const allWords = [data.targetWord, ...data.distractors].sort(() => Math.random() - 0.5);
      setOptions(allWords);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [collectedFlowers.length, level]);

  // Initial Load Logic
  useEffect(() => {
    if (!round && collectedFlowers.length < 5) {
        loadRound();
    }
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []); 

  const speakChallenge = useCallback(() => {
    if (!round || showWin) return;
    speakSimple(`Find the word... ${round.targetWord}`, 0.8);
  }, [round, showWin, speakSimple]);

  // Auto-speak when round loads
  useEffect(() => {
    if (round && !loading && !showWin && !selectedWord) {
      const timer = setTimeout(speakChallenge, 600);
      return () => clearTimeout(timer);
    }
  }, [round, loading, showWin, speakChallenge, selectedWord]);

  // Handle Win State
  useEffect(() => {
    if (collectedFlowers.length >= 5 && !showWin) {
        setShowWin(true);
        audioService.playSuccess(); // Play fanfare
        setTimeout(() => {
           speakSimple("Amazing! You grew a full garden! You are a reading superstar!");
        }, 1000);
        addStars(20); // Bonus stars
        // Clear round state when winning
        localStorage.removeItem(ROUND_KEY);
        setRound(null);
    }
  }, [collectedFlowers, showWin, speakSimple, addStars, ROUND_KEY]);

  const restartGame = () => {
      setCollectedFlowers([]);
      setRound(null);
      localStorage.removeItem(FLOWERS_KEY);
      localStorage.removeItem(ROUND_KEY);
      setShowWin(false);
      
      // Increase overall difficulty level when starting a new garden
      setLevel(prev => prev + 1);
      
      // Need to defer loading slightly so level state updates
      setTimeout(() => loadRound(), 100);
  };

  const handleSelect = (word: string) => {
    if (selectedWord || !round || showWin) return; // Prevent interactions
    
    setSelectedWord(word);
    
    if (word === round.targetWord) {
      // --- Correct Answer Flow ---
      setIsCorrect(true);
      audioService.playSuccess();
      
      // Add to collection
      setCollectedFlowers(prev => [...prev, word]);

      // Reward: Speak "Correct!" then the context sentence
      // Wait briefly for SFX to start
      setTimeout(() => {
          if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            
            const preferredVoice = getPreferredVoice();

            // 1. Praise
            const u1 = new SpeechSynthesisUtterance("Correct!");
            u1.rate = 1.2;
            u1.pitch = 1.3;
            if (preferredVoice) u1.voice = preferredVoice;
            u1.onstart = () => setIsSpeaking(true);

            // 2. Context Sentence
            const u2 = new SpeechSynthesisUtterance(round.contextSentence);
            u2.rate = 0.9;
            if (preferredVoice) u2.voice = preferredVoice;

            window.speechSynthesis.speak(u1);
            window.speechSynthesis.speak(u2);
            u2.onend = () => {
                setIsSpeaking(false);
                setTimeout(loadRound, 1000);
            };
          } else {
             setTimeout(loadRound, 1500);
          }

      }, 100);
    } else {
      // --- Incorrect Answer ---
      setIsCorrect(false);
      audioService.playError();
      speakSimple(`Not quite. Try again! ${round.hint}`);
      setTimeout(() => {
          setSelectedWord(null);
          setIsCorrect(null);
      }, 1500);
    }
  };

  const getMood = () => {
    if (showWin) return 'excited';
    if (isSpeaking) return 'speaking';
    if (isCorrect === true) return 'happy';
    if (isCorrect === false) return 'sad';
    return 'happy';
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-sky-200 to-green-100 relative font-fredoka overflow-hidden">
      
      {/* --- SCENE BACKGROUND --- */}
      <div className="absolute top-[-20px] left-[-20px] w-32 h-32 bg-yellow-300 rounded-full blur-xl opacity-80 z-0 animate-pulse"></div>
      <div className="absolute top-10 right-10 text-6xl opacity-60 animate-bounce-slow" style={{ animationDuration: '6s' }}>☁️</div>
      <div className="absolute top-20 left-20 text-5xl opacity-40 animate-bounce-slow" style={{ animationDuration: '8s' }}>☁️</div>
      <div className="absolute bottom-0 w-full h-1/3 bg-gradient-to-t from-green-400 to-green-200 rounded-t-[50px] z-0"></div>

      {/* Header */}
      <div className="relative z-20 p-4 flex justify-between items-center">
        <button onClick={() => { window.speechSynthesis.cancel(); onBack(); }} className="bg-white/40 hover:bg-white/60 p-2 rounded-full backdrop-blur-sm transition-colors">← Back</button>
        <div className="flex gap-2">
             <div className="bg-white/80 px-3 py-1 rounded-full text-green-800 font-bold shadow-sm border border-green-200 flex items-center gap-1">
                 <span>🌻</span>
                 <span>{collectedFlowers.length}/5</span>
             </div>
             <div className="bg-white/80 px-3 py-1 rounded-full text-blue-800 font-bold shadow-sm border border-blue-200">
                 Lvl {level}
             </div>
        </div>
        <div className="w-8"></div>
      </div>

      {/* Main Game Area */}
      <div className="flex-1 flex flex-col items-center justify-end pb-4 relative z-10">
        
        <div className="absolute top-16 right-4 transform scale-90 transition-transform duration-500">
            <ZoeyAvatar mood={getMood()} size="sm" />
        </div>

        {/* Context / Hint Board */}
        <div className="absolute top-20 left-4 right-20 z-10">
            <div className="bg-[#8D6E63] p-1 rounded-lg shadow-lg transform -rotate-1 origin-left animate-sway-slow">
                <div className="bg-[#FFF3E0] p-3 rounded border-2 border-[#5D4037] text-center relative">
                     <div className="absolute top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-400 rounded-full shadow-inner"></div>
                     {loading ? (
                         <div className="flex flex-col items-center py-2">
                            <svg className="animate-spin h-6 w-6 text-orange-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <p className="text-orange-800 font-bold animate-pulse">Planting seeds...</p>
                         </div>
                     ) : round ? (
                         <>
                             <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-1">Clue</p>
                             <p className="text-lg font-black text-orange-900 leading-tight">"{round.hint}"</p>
                             <button onClick={speakChallenge} className="mt-1 text-orange-400 hover:text-orange-600">🔊 Listen</button>
                         </>
                     ) : (
                         <p className="text-red-400">Garden closed.</p>
                     )}
                </div>
            </div>
            <div className="w-2 h-20 bg-[#5D4037] mx-auto -mt-2 shadow-inner"></div>
        </div>

        {/* The Garden */}
        <div className="absolute bottom-32 w-full px-4 flex justify-around items-end pointer-events-none">
             {[...Array(5)].map((_, i) => (
                 <div key={i} className="w-16 h-16 relative flex justify-center items-end">
                     {i < collectedFlowers.length ? (
                         <BloomFlower word={collectedFlowers[i]} />
                     ) : (
                         <div className="w-8 h-2 bg-black/10 rounded-full mb-1"></div>
                     )}
                 </div>
             ))}
        </div>

        {/* Options */}
        {!loading && round && !showWin && (
             <div className="w-full px-4 mb-4">
                 <div className="grid grid-cols-3 gap-3">
                     {options.map((word, idx) => {
                         let btnColor = "bg-white border-green-200 text-green-800";
                         if (selectedWord === word) {
                             if (isCorrect === true) btnColor = "bg-green-400 border-green-500 text-white scale-105";
                             else if (isCorrect === false) btnColor = "bg-red-400 border-red-500 text-white scale-95";
                         }

                         return (
                             <button
                                key={idx}
                                onClick={() => handleSelect(word)}
                                disabled={!!selectedWord}
                                className={`${btnColor} h-20 rounded-2xl shadow-[0_4px_0_rgba(0,0,0,0.1)] border-b-4 font-black text-xl transition-all active:translate-y-1 active:shadow-none disabled:opacity-80 flex flex-col items-center justify-center relative overflow-hidden group`}
                             >
                                 <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                                 <span className="relative z-10">{word}</span>
                             </button>
                         );
                     })}
                 </div>
             </div>
        )}
        
        {/* Win Overlay */}
        {showWin && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                <div className="bg-white rounded-3xl p-8 text-center shadow-2xl border-4 border-yellow-400 animate-bounce-slow max-w-sm w-full">
                    <div className="text-6xl mb-2">💐</div>
                    <h2 className="text-3xl font-black text-green-800 mb-2">Garden Full!</h2>
                    <p className="text-gray-600 font-bold mb-6">You grew 5 beautiful words!</p>
                    <button 
                        onClick={restartGame}
                        className="w-full bg-yellow-400 hover:bg-yellow-300 text-yellow-900 text-xl font-black py-4 rounded-2xl shadow-[0_4px_0_rgb(202,138,4)] active:translate-y-1 active:shadow-none transition-all"
                    >
                        Plant New Garden 🌱
                    </button>
                </div>
            </div>
        )}

      </div>
    </div>
  );
};

export default WordGarden;
