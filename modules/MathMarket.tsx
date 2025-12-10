import React, { useState, useEffect, useCallback } from 'react';
import { generateMathProblem, generateSpeech } from '../services/geminiService';
import { MathProblem } from '../types';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';
import LevelUpModal from '../components/LevelUpModal';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

const MathMarket: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const LEVEL_KEY = `ZOEY_MARKET_LEVEL_NUM_${userName}`;

  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [loading, setLoading] = useState(true);
  
  // New Numeric Level System (1+)
  const [level, setLevel] = useState<number>(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });
  
  const [streak, setStreak] = useState(0);
  
  // Game States
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);

  // Equation Visibility Logic: Always true for K-1 for visual reinforcement
  const showEquation = true;

  useEffect(() => {
    localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  const speakText = useCallback(async (text: string) => {
    setIsSpeaking(true);
    try {
        const audioData = await generateSpeech(text);
        if (audioData) {
            await audioService.playEncodedAudio(audioData);
        }
    } catch (e) {
        console.error("Gemini TTS failed, attempting fallback", e);
        if ('speechSynthesis' in window) {
             const utterance = new SpeechSynthesisUtterance(text);
             window.speechSynthesis.speak(utterance);
        }
    } finally {
        setIsSpeaking(false);
    }
  }, []);

  const getDifficultyFromLevel = (lvl: number): 'easy' | 'medium' | 'hard' => {
      if (lvl <= 5) return 'easy';
      if (lvl <= 10) return 'medium';
      return 'hard';
  };

  const loadProblem = async (currentLevel: number) => {
    audioService.stopSpeech();
    setIsSpeaking(false);
    setLoading(true);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setShowExplanation(false);
    
    try {
      const diff = getDifficultyFromLevel(currentLevel);
      const data = await generateMathProblem(diff);
      setProblem(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProblem(level);
    return () => {
      audioService.stopSpeech();
    };
  }, []); 

  useEffect(() => {
    if (problem && !loading && !showExplanation && !showLevelUp) {
      const timer = setTimeout(() => {
        speakText(`${problem.narrative}. ${showEquation ? problem.question : 'How many?'}`);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [problem, loading, showExplanation, showLevelUp, speakText, showEquation]);

  const handleReplay = () => {
    if (problem && !showExplanation) {
      audioService.playClick();
      speakText(`${problem.narrative}. ${showEquation ? problem.question : 'How many?'}`);
    }
  };

  const handleAnswer = (ans: number) => {
    if (selectedAnswer !== null) return; 
    
    audioService.playClick();
    audioService.stopSpeech();
    setIsSpeaking(false);
    setSelectedAnswer(ans);
    
    if (problem && ans === problem.correctAnswer) {
      setIsCorrect(true);
      addStars(10);

      const newStreak = streak + 1;
      setStreak(newStreak);

      // Level up every 3 correct answers
      if (newStreak >= 3) {
          setTimeout(() => {
              setShowLevelUp(true);
          }, 1000);
      } else {
          audioService.playSuccess(); 
          setTimeout(() => loadProblem(level), 2000);
      }

    } else {
      setIsCorrect(false);
      audioService.playError();
      setStreak(0); 
      setTimeout(() => {
          setShowExplanation(true);
          if (problem) {
              speakText(`Oopsie! Let's solve this together. ${problem.explanation}`);
          }
      }, 1000);
    }
  };

  const handleLevelUpClose = () => {
      setShowLevelUp(false);
      const newLevel = level + 1;
      setLevel(newLevel);
      setStreak(0);
      loadProblem(newLevel);
  };

  const handleNextAfterExplanation = () => {
      // Stay on same level if wrong
      loadProblem(level);
  };

  const getMood = () => {
    if (showExplanation) return 'speaking';
    if (isSpeaking) return 'speaking';
    if (isCorrect === true) return 'excited';
    if (isCorrect === false) return 'sad';
    return 'happy';
  };

  return (
    <div className="flex flex-col h-full relative overflow-hidden font-fredoka bg-sky-300">
      
      {/* Background Styles (omitted full styles block for brevity, same as before) */}
      <style>{`
        @keyframes scrollClouds { 0% { background-position: 0 0; } 100% { background-position: 600px 0; } }
        @keyframes sway { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } }
        @keyframes bob { 0% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-4px) rotate(2deg); } 100% { transform: translateY(0) rotate(0deg); } }
        @keyframes signSwing { 0%, 100% { transform: rotate(-3deg) translateX(-1px); } 50% { transform: rotate(3deg) translateX(1px); } }
        @keyframes boardSwing { 0%, 100% { transform: rotate(-1deg); } 50% { transform: rotate(1deg); } }
        .animate-sway { animation: sway 5s ease-in-out infinite; transform-origin: top center; }
        .animate-bob { animation: bob 3s ease-in-out infinite; }
        .animate-sign-swing { animation: signSwing 6s ease-in-out infinite; transform-origin: top center; }
        .animate-board-swing { animation: boardSwing 6s ease-in-out infinite; }
      `}</style>

      {/* Simplified Background Layers */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-400 to-sky-100 z-0"></div>
      <div className="absolute top-[-30px] right-[-30px] w-48 h-48 bg-yellow-300 rounded-full blur-2xl opacity-70 z-0 animate-pulse"></div>
      <div className="absolute inset-0 z-0 opacity-60" style={{ backgroundImage: `url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMjAwIDEwMCI+CiAgPHBhdGggZD0iTTE1MCw0MCBRMTY1LDI1IDE4MCw0MCBRMTkwLDQwIDE9MCw1MCBRMTkwLDYwIDE4MCw2MCBMMTUwLDYwIFExMzAsNjAgMTUwLDUwIFExMzAsMzUgMTUwLDQwIFoiIGZpbGw9IiNmZmYiIG9wYWNpdHk9IjAuOCIvPgogIDxwYXRoIGQ9Ik01MCw2MCBRNjUsNDUgODAsNjAgUTkwLDYwIDkwLDcwIFE5MCw4MCA4MCw4MCBMNTAsODAgUTMwLDgwIDMwLDcwIFEzMCw1NSA1MCw2MCBaIiBmaWxsPSIjZmZmIiBvcGFjaXR5PSIwLjgiLz4KPC9zdmc+")`, backgroundSize: '300px 150px', animation: 'scrollClouds 40s linear infinite' }}></div>
      <div className="absolute bottom-0 left-0 right-0 h-[40%] z-0 pointer-events-none" style={{ background: 'linear-gradient(to bottom, #E6D690 0%, #D7CCC8 100%)', borderTop: '6px solid #C0B283' }}>
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(#8D6E63 2px, transparent 2px)', backgroundSize: '24px 24px' }}></div>
      </div>

      {/* Header */}
      <div className="relative z-20 shadow-xl">
        <div className="h-8 w-full bg-gradient-to-r from-red-500 to-red-600"></div>
        <div className="h-12 w-full flex overflow-visible">
            {[...Array(10)].map((_, i) => (
                <div key={i} className={`flex-1 ${i % 2 === 0 ? 'bg-red-500' : 'bg-white'} rounded-b-full shadow-md origin-top animate-sway`} style={{ animationDelay: `${i * 0.2}s` }}></div>
            ))}
        </div>
        <div className="absolute top-2 left-0 right-0 flex justify-between px-4 items-center">
             <button onClick={() => { audioService.stopSpeech(); onBack(); }} className="bg-white/20 p-2 rounded-full backdrop-blur-md text-white font-bold hover:bg-white/30 transition-colors">← Back</button>
             <div className="flex flex-col items-center animate-sign-swing origin-top">
                 <h2 className="text-white font-black text-xl drop-shadow-md tracking-wide bg-red-600/50 px-4 py-1 rounded-full backdrop-blur-sm border-2 border-red-400/50">MARKET DAY</h2>
                 <div className="bg-yellow-400 text-yellow-900 text-xs font-bold px-2 py-0.5 rounded-full mt-1 shadow-sm uppercase border border-yellow-600">
                     Level {level}
                 </div>
             </div>
             <div className="w-12"></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center p-4 overflow-y-auto relative z-10">
        
        {/* Zoey */}
        <div className={`mb-2 transform transition-all duration-500 origin-bottom drop-shadow-2xl ${showExplanation ? 'scale-100 z-50 translate-y-10' : 'scale-75'}`}>
           <ZoeyAvatar mood={getMood()} size={showExplanation ? "md" : "sm"} />
        </div>

        {loading ? (
           <div className="bg-white/90 backdrop-blur-sm p-8 rounded-3xl shadow-xl flex flex-col items-center border-4 border-orange-200">
               <svg className="animate-spin h-10 w-10 text-orange-500 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                   <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                   <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
               </svg>
               <div className="text-orange-800 font-bold animate-pulse">Setting up the stall...</div>
           </div>
        ) : problem ? (
          <div className="w-full max-w-md flex flex-col gap-4 pb-8">
            
            {/* Stall Display */}
            <div className="bg-[#8D6E63] p-2 rounded-t-xl shadow-2xl relative mt-4 border-b-8 border-[#5D4037]">
                 <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: `repeating-linear-gradient(45deg, transparent, transparent 10px, #000 10px, #000 12px)` }}></div>

                 <div className="bg-gray-800 border-4 border-[#5D4037] rounded-lg p-4 text-center mb-4 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] relative z-10 transform origin-top animate-board-swing">
                     <button onClick={handleReplay} className={`absolute top-2 right-2 text-white bg-white/10 hover:bg-white/20 rounded-full p-2 transition-all ${isSpeaking ? 'animate-pulse bg-yellow-500/50' : ''}`} aria-label="Read problem aloud">🔊</button>
                     <p className="text-white font-hand text-lg leading-snug px-2 pt-2">{problem.narrative}</p>
                 </div>

                 <div className="bg-[#D7CCC8] h-32 rounded-lg shadow-[inset_0_4px_8px_rgba(0,0,0,0.2)] flex items-center justify-center relative overflow-hidden z-10">
                     <div className="absolute inset-x-0 bottom-0 h-4 bg-[#A1887F] opacity-50"></div>
                     <div className="flex gap-4 items-end pb-2">
                         <span className="text-5xl drop-shadow-lg transform -rotate-12 animate-bob" style={{ animationDelay: '0s' }}>{problem.itemEmoji}</span>
                         <span className="text-6xl drop-shadow-xl transform rotate-6 z-10 animate-bob" style={{ animationDelay: '0.8s', animationDuration: '2.8s' }}>{problem.itemEmoji}</span>
                         <span className="text-5xl drop-shadow-lg transform -rotate-6 animate-bob" style={{ animationDelay: '1.6s', animationDuration: '3.2s' }}>{problem.itemEmoji}</span>
                     </div>
                 </div>
            </div>

            {/* Question */}
            <div className={`bg-white rounded-2xl p-4 shadow-lg text-center border-4 ${showEquation ? 'border-orange-200' : 'border-purple-200 bg-purple-50'} -mt-2 z-20 relative transform hover:scale-[1.02] transition-transform`}>
                <p className="text-4xl font-black text-orange-800 tracking-widest">{problem.question} = ?</p>
            </div>

            {/* Crates */}
            <div className="grid grid-cols-2 gap-4 mt-2 z-10">
              {problem.options.map((opt, idx) => {
                 let bgClass = "bg-[#F5F5F5]";
                 let borderClass = "border-[#E0E0E0]";
                 let textClass = "text-gray-700";
                 let ringClass = "hover:ring-4 hover:ring-orange-300";
                 
                 if (selectedAnswer === opt) {
                   if (isCorrect) {
                       bgClass = "bg-green-100";
                       borderClass = "border-green-500";
                       textClass = "text-green-800";
                       ringClass = "ring-4 ring-green-300";
                   } else {
                       bgClass = "bg-red-100";
                       borderClass = "border-red-500";
                       textClass = "text-red-800";
                       ringClass = "ring-4 ring-red-300";
                   }
                 }

                 return (
                  <button
                    key={idx}
                    onClick={() => !showExplanation && handleAnswer(opt)}
                    disabled={showExplanation || showLevelUp}
                    className={`${bgClass} border-b-8 ${borderClass} ${ringClass} h-24 rounded-2xl shadow-xl transition-all active:translate-y-2 active:border-b-0 active:shadow-none flex flex-col items-center justify-center group relative overflow-hidden disabled:opacity-50 disabled:transform-none`}
                  >
                    <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'linear-gradient(90deg, transparent 50%, #000 50%)', backgroundSize: '4px 100%' }}></div>
                    <span className={`text-4xl font-black ${textClass} relative z-10 transform transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>{opt}</span>
                  </button>
                 );
              })}
            </div>
          </div>
        ) : (
          <div className="text-red-500 bg-white p-4 rounded-xl shadow-lg">Could not load market.</div>
        )}
      </div>

      {/* Explanation Overlay */}
      {showExplanation && problem && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-md p-6 animate-fade-in-up">
               <div className="mt-32 bg-white rounded-3xl p-6 shadow-2xl border-4 border-yellow-400 max-w-sm text-center relative">
                   <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-yellow-400 text-yellow-900 font-black px-4 py-1 rounded-full shadow-md uppercase tracking-wide">Zoey Helping</div>
                   <div className="bg-slate-100 rounded-xl p-4 mb-6 mt-2 border-l-4 border-blue-400 text-left">
                       <p className="text-slate-700 text-lg font-medium leading-relaxed">"{problem.explanation}"</p>
                   </div>
                   <div className="flex gap-2 justify-center">
                       <button onClick={() => speakText(problem.explanation)} className="bg-blue-100 text-blue-700 p-3 rounded-full hover:bg-blue-200 transition-colors" aria-label="Replay Explanation">🔊</button>
                       <button onClick={handleNextAfterExplanation} className="flex-1 bg-green-500 hover:bg-green-400 text-white font-black py-3 px-6 rounded-xl shadow-[0_4px_0_rgb(21,128,61)] active:translate-y-1 active:shadow-none">Got it! Try Next ➜</button>
                   </div>
               </div>
          </div>
      )}

      {/* Success Overlay (Small) */}
      {isCorrect && !showLevelUp && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm pointer-events-none">
             <div className="bg-yellow-400 border-4 border-white p-8 rounded-full shadow-2xl animate-bounce text-center">
                 <div className="text-6xl mb-2">🌟</div>
                 <div className="text-2xl font-black text-yellow-900">Tasty!</div>
                 <div className="text-sm font-bold text-yellow-800">+10 Stars</div>
             </div>
          </div>
      )}

      {/* Level Up Modal */}
      {showLevelUp && (
          <LevelUpModal level={level + 1} onClose={handleLevelUpClose} />
      )}
    </div>
  );
};

export default MathMarket;