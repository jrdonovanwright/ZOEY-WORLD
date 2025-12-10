
import React, { useState, useEffect } from 'react';
import ZoeyAvatar from '../components/ZoeyAvatar';
import { audioService } from '../services/audioService';
import { generateBeadPattern } from '../services/geminiService';

interface Props {
  userName: string;
  onBack: () => void;
  addStars: (amount: number) => void;
}

const BEAD_COLORS = [
    { id: 'red', color: 'bg-red-500' },
    { id: 'blue', color: 'bg-blue-500' },
    { id: 'gold', color: 'bg-yellow-400' },
    { id: 'green', color: 'bg-green-500' },
];

// Progressively harder patterns (Tutorial Levels)
// Updated for Kindergarten Curriculum: AB, AABB, ABC
const PATTERN_LEVELS = [
    // Level 1: Simple AB (ABAB...)
    ['red', 'blue', 'red', 'blue'], 
    // Level 2: Simple AB with diff colors
    ['green', 'gold', 'green', 'gold'], 
    // Level 3: AABB (Red Red Blue Blue)
    ['red', 'red', 'blue', 'blue'], 
    // Level 4: AABB with diff colors
    ['green', 'green', 'gold', 'gold'],
    // Level 5: ABC (Red Blue Green)
    ['red', 'blue', 'green', 'red', 'blue', 'green'],
    // Level 6: AAB (Red Red Blue)
    ['red', 'red', 'blue', 'red', 'red', 'blue']
];

const BeadBuilder: React.FC<Props> = ({ userName, onBack, addStars }) => {
  const LEVEL_KEY = `ZOEY_BEAD_LEVEL_${userName}`;
  
  const [level, setLevel] = useState(() => {
      return parseInt(localStorage.getItem(LEVEL_KEY) || '1');
  });

  const [currentPattern, setCurrentPattern] = useState<string[]>([]);
  const [userBeads, setUserBeads] = useState<string[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
      localStorage.setItem(LEVEL_KEY, level.toString());
  }, [level, LEVEL_KEY]);

  useEffect(() => {
      startLevel(level);
  }, []);

  const startLevel = async (lvl: number) => {
      setLoading(true);
      setUserBeads([]);
      setIsSuccess(false);

      let pat: string[] = [];
      
      // Use Static Patterns for Levels 1-6, AI for 7+
      if (lvl <= 6) {
          const index = (lvl - 1) % PATTERN_LEVELS.length;
          pat = PATTERN_LEVELS[index];
          setLoading(false);
      } else {
          try {
              const data = await generateBeadPattern(lvl);
              pat = data.pattern;
          } catch (e) {
              // Fallback to random known pattern if AI fails
              const index = (lvl - 1) % PATTERN_LEVELS.length;
              pat = PATTERN_LEVELS[index];
          } finally {
              setLoading(false);
          }
      }
      
      // Calculate repeating length for win condition
      const repeatCount = pat.length < 6 ? 3 : 2;
      const fullTarget = Array(repeatCount).fill(pat).flat();
      
      // Pre-fill logic: Give them the first unit + 1 bead to start
      const prefillCount = pat.length + (lvl < 3 ? 1 : 0);
      
      setCurrentPattern(pat);
      setUserBeads(fullTarget.slice(0, prefillCount));
  };

  const handleBeadClick = (colorId: string) => {
      if (isSuccess || loading) return;

      // Calculate what the next bead SHOULD be based on the repeating pattern
      const currentIndex = userBeads.length;
      const patternIndex = currentIndex % currentPattern.length;
      const correctColor = currentPattern[patternIndex];

      if (colorId === correctColor) {
          audioService.playClick();
          const newBeads = [...userBeads, colorId];
          setUserBeads(newBeads);

          // Win condition: Complete 2 full cycles or max visual length
          const winLength = currentPattern.length * 2 + 2; // Complete at least 2 cycles + a bit
          if (newBeads.length >= winLength) {
              // Level Complete
              setIsSuccess(true);
              audioService.playSuccess();
              addStars(10);
              setTimeout(() => {
                  const nextLvl = level + 1;
                  setLevel(nextLvl);
                  startLevel(nextLvl);
              }, 2500);
          }
      } else {
          audioService.playError();
      }
  };

  return (
    <div className="flex flex-col h-full bg-[#FFF8E1] relative font-fredoka">
        {/* Header */}
        <div className="p-4 flex justify-between items-center bg-white shadow-sm z-10">
            <button onClick={onBack} className="text-orange-800 font-bold">← Back</button>
            <div className="flex items-center gap-2">
                <h2 className="text-orange-900 font-black">Bead Builder</h2>
                <span className="bg-orange-100 text-orange-800 text-xs px-2 py-1 rounded-full font-bold">Lvl {level}</span>
            </div>
            <div className="w-8"></div>
        </div>

        {/* Workspace */}
        <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden">
            {/* Zoey */}
            <div className="absolute top-4 right-4 transform scale-75">
                 <ZoeyAvatar mood={isSuccess ? 'excited' : 'happy'} size="sm" />
            </div>

            {loading ? (
                <div className="flex flex-col items-center animate-pulse">
                    <svg className="animate-spin h-12 w-12 text-orange-400 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-orange-800 font-bold">Designing Pattern...</span>
                </div>
            ) : (
                <>
                    {/* String */}
                    <div className="w-full h-2 bg-stone-400 relative my-12 shadow-inner">
                        <div className="absolute inset-0 flex items-center px-4 gap-1 overflow-x-auto no-scrollbar mask-image-linear-gradient(to right, transparent, black 10%, black 90%, transparent)">
                            {userBeads.map((colorId, i) => (
                                <div 
                                    key={i} 
                                    className={`w-10 h-10 rounded-full shadow-lg border-2 border-white/50 flex-shrink-0 ${BEAD_COLORS.find(c => c.id === colorId)?.color} animate-pop`}
                                ></div>
                            ))}
                            {/* Ghost Bead (Hint) */}
                            {!isSuccess && (
                                <div className="w-10 h-10 rounded-full border-4 border-dashed border-gray-300 flex-shrink-0 animate-pulse opacity-50"></div>
                            )}
                        </div>
                    </div>
                    
                    {isSuccess && (
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white p-4 rounded-xl shadow-xl border-4 border-green-400 animate-bounce z-20 text-center">
                            <p className="text-2xl font-black text-green-600">Beautiful!</p>
                            <p className="text-sm text-gray-500 font-bold">Next Pattern Coming...</p>
                        </div>
                    )}
                </>
            )}
        </div>

        {/* Palette */}
        <div className="bg-white p-6 rounded-t-[40px] shadow-[0_-4px_20px_rgba(0,0,0,0.1)] z-20">
            <p className="text-center text-gray-500 font-bold mb-4">What comes next?</p>
            <div className="flex justify-center gap-4">
                {BEAD_COLORS.map(bead => (
                    <button 
                        key={bead.id}
                        onClick={() => handleBeadClick(bead.id)}
                        disabled={loading}
                        className={`w-20 h-20 rounded-full ${bead.color} shadow-xl border-4 border-white transform transition-transform active:scale-90 hover:scale-110 disabled:opacity-50 disabled:scale-100`}
                    ></button>
                ))}
            </div>
        </div>
    </div>
  );
};

export default BeadBuilder;
