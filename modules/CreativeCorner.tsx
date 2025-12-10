import React, { useState, useEffect, useRef, useCallback } from 'react';
import { generateRhymeTarget, checkRhyme } from '../services/geminiService';
import { getPreferredVoice } from '../services/settingsService';
import { RhymeChallenge, RhymeResult } from '../types';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';
import LevelUpModal from '../components/LevelUpModal';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

const CreativeCorner: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const CHALLENGE_KEY = `ZOEY_RHYME_CHALLENGE_${userName}`;
  const INPUT_KEY = `ZOEY_RHYME_INPUT_${userName}`;
  const RESULT_KEY = `ZOEY_RHYME_RESULT_${userName}`;
  const STREAK_KEY = `ZOEY_RHYME_STREAK_${userName}`;
  const LEVEL_KEY = `ZOEY_RHYME_LEVEL_NUM_${userName}`; // New key

  const [challenge, setChallenge] = useState<RhymeChallenge | null>(() => {
    try {
        const saved = localStorage.getItem(CHALLENGE_KEY);
        return saved ? JSON.parse(saved) : null;
    } catch (e) { return null; }
  });
  
  const [level, setLevel] = useState<number>(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });

  const [streak, setStreak] = useState(() => {
      return parseInt(localStorage.getItem(STREAK_KEY) || '0');
  });

  const [loading, setLoading] = useState(!challenge);
  const [userInput, setUserInput] = useState(() => {
      return localStorage.getItem(INPUT_KEY) || '';
  });

  const [result, setResult] = useState<RhymeResult | null>(() => {
    try {
        const saved = localStorage.getItem(RESULT_KEY);
        return saved ? JSON.parse(saved) : null;
    } catch (e) { return null; }
  });

  const [isListening, setIsListening] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
      localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  useEffect(() => {
      if (challenge) localStorage.setItem(CHALLENGE_KEY, JSON.stringify(challenge));
      else localStorage.removeItem(CHALLENGE_KEY);
  }, [challenge, CHALLENGE_KEY]);

  useEffect(() => {
      localStorage.setItem(INPUT_KEY, userInput);
  }, [userInput, INPUT_KEY]);

  useEffect(() => {
      localStorage.setItem(STREAK_KEY, streak.toString());
  }, [streak, STREAK_KEY]);

  useEffect(() => {
      if (result) localStorage.setItem(RESULT_KEY, JSON.stringify(result));
      else localStorage.removeItem(RESULT_KEY);
  }, [result, RESULT_KEY]);

  useEffect(() => {
    if (!challenge) {
        loadChallenge();
    }
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
      window.speechSynthesis.cancel();
    };
  }, []);

  const speak = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.95;
        u.pitch = 1.1; 
        const preferredVoice = getPreferredVoice();
        if (preferredVoice) u.voice = preferredVoice;
        u.onstart = () => setIsSpeaking(true);
        u.onend = () => setIsSpeaking(false);
        u.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(u);
    }
  }, []);

  const getDifficulty = (lvl: number): 'easy' | 'medium' | 'hard' => {
      if (lvl <= 3) return 'easy';
      if (lvl <= 6) return 'medium';
      return 'hard';
  };

  const loadChallenge = async () => {
    window.speechSynthesis.cancel();
    setLoading(true);
    setResult(null);
    setUserInput('');
    setChallenge(null); 
    
    try {
      const diff = getDifficulty(level);
      const data = await generateRhymeTarget(diff);
      setChallenge(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
      if (challenge && !loading && !result && !showLevelUp) {
          const timer = setTimeout(() => {
              speak(`${challenge.context} ${challenge.word}`);
          }, 500);
          return () => clearTimeout(timer);
      }
  }, [challenge, loading, result, showLevelUp, speak]);

  const startListening = () => {
    if (!('webkitSpeechRecognition' in window)) {
        alert("Voice not supported on this browser.");
        return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        setIsListening(true);
        audioService.playClick();
    };

    recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setUserInput(transcript);
    };

    recognition.onend = () => {
        setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopListening = () => {
    if (recognitionRef.current) {
        recognitionRef.current.stop();
    }
  };

  const handleSubmit = async () => {
    if (!userInput.trim() || !challenge) return;
    
    setIsEvaluating(true);
    try {
        const feedback = await checkRhyme(challenge.word, userInput);
        setResult(feedback);
        
        if (feedback.isRhyme) {
            audioService.playSuccess();
            addStars(10);
            
            const newStreak = streak + 1;
            setStreak(newStreak);
            
            // Level up every 3 correct rhymes
            if (newStreak >= 3) {
                 setTimeout(() => {
                     setShowLevelUp(true);
                 }, 1000);
            } else {
                 setTimeout(() => speak(feedback.feedback), 500);
            }

        } else {
            audioService.playError();
            setStreak(0); 
            setTimeout(() => speak(feedback.feedback), 500);
        }
    } catch (e) {
        console.error(e);
    } finally {
        setIsEvaluating(false);
    }
  };

  const handleLevelUpClose = () => {
      setShowLevelUp(false);
      setLevel(l => l + 1);
      setStreak(0);
      loadChallenge();
  };

  const getMood = () => {
    if (isSpeaking) return 'speaking';
    if (isListening) return 'surprised'; 
    if (isEvaluating) return 'thinking';
    if (result?.isRhyme) return 'excited';
    if (result && !result.isRhyme) return 'sad';
    return 'happy';
  };

  const handleReplay = () => {
      if (challenge) {
          audioService.playClick();
          speak(`${challenge.context} ${challenge.word}`);
      }
  };

  return (
    <div className="flex flex-col h-full bg-[#F3E5F5] relative overflow-hidden">
      <div className="absolute top-[-10%] right-[-20%] w-64 h-64 bg-pink-300 rounded-full blur-3xl opacity-50"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-72 h-72 bg-purple-300 rounded-full blur-3xl opacity-50"></div>

      <div className="relative z-10 p-4 flex items-center justify-between">
        <button onClick={() => { window.speechSynthesis.cancel(); onBack(); }} className="bg-white/50 p-2 rounded-full backdrop-blur-sm hover:bg-white/80 transition-colors">← Back</button>
        <div className="flex flex-col items-center">
            <div className="bg-white px-4 py-1 rounded-full shadow-sm border border-purple-200 font-bold text-purple-800 flex gap-2 items-center">
                <span>🎨</span> 
                <span className="hidden sm:inline">Rhyme Time</span>
            </div>
            <div className="text-[10px] font-black bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full mt-1 uppercase tracking-wider shadow-sm">
                Level {level}
            </div>
        </div>
        <button onClick={loadChallenge} className="bg-purple-200 hover:bg-purple-300 text-purple-800 px-3 py-2 rounded-xl font-bold text-xs transition-colors">
            New Word 🔄
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center p-6 overflow-y-auto">
        
        <div className="mb-4 relative">
            <ZoeyAvatar mood={getMood()} size="md" />
            {isSpeaking && <div className="absolute -top-2 -right-4 text-2xl animate-bounce">🎵</div>}
        </div>

        <div className="relative w-full max-w-sm">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-4 h-8 bg-yellow-800 rounded-t-lg"></div>
            <div className="bg-white rounded-xl shadow-xl border-8 border-yellow-700 p-6 text-center relative z-10 group min-h-[220px] flex flex-col justify-center">
                {loading ? (
                    <div className="flex flex-col items-center justify-center h-full">
                         <svg className="animate-spin h-8 w-8 text-purple-400 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                         </svg>
                         <div className="animate-pulse text-purple-400 font-bold">Setting up canvas...</div>
                    </div>
                ) : challenge ? (
                    <>
                        <button onClick={handleReplay} className="absolute top-2 right-2 text-purple-300 hover:text-purple-600 transition-colors" aria-label="Replay word">🔊</button>
                        <p className="text-gray-500 text-sm font-bold uppercase tracking-wide mb-2">Can you rhyme with...</p>
                        <div className="text-7xl mb-2 animate-bounce-slow transform transition-transform group-hover:scale-110">{challenge.emoji}</div>
                        <h2 className="text-5xl font-black text-purple-900 mb-1">{challenge.word}</h2>
                        <div className="h-1 w-20 bg-purple-200 mx-auto rounded-full"></div>
                    </>
                ) : (
                    <div className="text-red-400">Could not load challenge.</div>
                )}
            </div>
            <div className="flex justify-between px-8 -mt-4 relative z-0">
                <div className="w-4 h-16 bg-yellow-800 transform rotate-12 rounded-b-lg"></div>
                <div className="w-4 h-16 bg-yellow-800 transform -rotate-12 rounded-b-lg"></div>
            </div>
        </div>

        {!loading && challenge && !result && (
            <div className="w-full max-w-xs mt-4 animate-fade-in-up">
                <div className="bg-white p-2 rounded-2xl shadow-md border-2 border-purple-100 flex items-center gap-2 mb-4">
                    <input type="text" value={userInput} onChange={(e) => setUserInput(e.target.value)} placeholder="Type or say a rhyme..." className="flex-1 bg-transparent outline-none px-2 text-lg font-bold text-gray-700 placeholder-gray-300" />
                    {isListening ? (
                        <button onClick={stopListening} className="bg-red-500 text-white w-10 h-10 rounded-xl animate-pulse flex items-center justify-center shadow-md">⏹️</button>
                    ) : (
                        <button onClick={startListening} className="bg-purple-500 text-white w-10 h-10 rounded-xl hover:bg-purple-600 flex items-center justify-center shadow-md transition-colors">🎤</button>
                    )}
                </div>
                <button onClick={handleSubmit} disabled={!userInput || isEvaluating} className="w-full bg-green-400 hover:bg-green-500 text-white text-xl font-black py-4 rounded-2xl shadow-[0_6px_0_rgb(22,163,74)] active:translate-y-1 active:shadow-none transition-all disabled:opacity-50 disabled:shadow-none disabled:translate-y-1">
                    {isEvaluating ? 'Checking...' : 'Check Rhyme! ✨'}
                </button>
            </div>
        )}

        {result && !showLevelUp && (
            <div className="w-full max-w-xs mt-6 animate-fade-in-up text-center">
                <div className={`p-6 rounded-3xl shadow-xl border-4 ${result.isRhyme ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                    <div className="text-5xl mb-2">{result.isRhyme ? '🎉' : '🤔'}</div>
                    <h3 className={`text-2xl font-black mb-2 ${result.isRhyme ? 'text-green-800' : 'text-red-800'}`}>{result.isRhyme ? 'Rhyme Time!' : 'Oopsie!'}</h3>
                    <p className="text-gray-700 font-bold mb-6 leading-tight">"{result.feedback}"</p>
                    <button onClick={loadChallenge} className="bg-yellow-400 hover:bg-yellow-300 text-yellow-900 font-bold py-3 px-6 rounded-xl shadow-md transition-transform active:scale-95 w-full">Play Again 🔄</button>
                </div>
            </div>
        )}
      </div>

      {showLevelUp && (
          <LevelUpModal level={level + 1} onClose={handleLevelUpClose} />
      )}
    </div>
  );
};

export default CreativeCorner;