
import React, { useEffect, useState } from 'react';
import { getAffirmation } from '../services/geminiService';
import { Affirmation } from '../types';
import { audioService } from '../services/audioService';
import ZoeyAvatar from '../components/ZoeyAvatar';

interface Props {
  onBack: () => void;
}

const AffirmationMirror: React.FC<Props> = ({ onBack }) => {
  const [affirmation, setAffirmation] = useState<Affirmation | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAffirmation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAffirmation = async () => {
    try {
      setLoading(true);
      audioService.playClick();
      const data = await getAffirmation();
      setAffirmation(data);
      audioService.playMagic();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-indigo-400 via-purple-400 to-pink-300 relative overflow-hidden">
      {/* Close Button */}
      <div className="absolute top-4 left-4 z-50">
         <button onClick={onBack} className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-full text-white text-2xl flex items-center justify-center shadow-lg border border-white/30 hover:bg-white/30 transition-colors">
           ✕
         </button>
      </div>

      {/* Content Container */}
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        
        {/* Magic Mirror Frame */}
        <div className="relative w-full max-w-sm aspect-[3/4] bg-white/10 backdrop-blur-xl rounded-[60px] border-8 border-white/40 shadow-2xl flex flex-col items-center justify-center p-8 overflow-hidden ring-4 ring-white/20">
            
            {/* Reflection/Shine effect */}
            <div className="absolute -top-20 -left-20 w-60 h-60 bg-white/20 blur-3xl rounded-full pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-full h-1/2 bg-gradient-to-t from-indigo-900/20 to-transparent pointer-events-none" />
            
            {/* Zoey reflecting in the mirror */}
            <div className="mb-6 scale-110 drop-shadow-2xl transition-transform duration-500">
                <ZoeyAvatar mood="happy" size="lg" />
            </div>

            {/* Text Overlay */}
            <div className="z-10 text-center w-full">
                {loading ? (
                     <div className="flex flex-col items-center">
                         <svg className="animate-spin h-10 w-10 text-white mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                             <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                             <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                         </svg>
                         <p className="text-white/80 text-xl font-bold animate-pulse">Looking for magic...</p>
                     </div>
                ) : affirmation ? (
                   <div className="animate-slide-up">
                       <p className="text-6xl mb-4 filter drop-shadow-lg transform hover:scale-110 transition-transform duration-300 cursor-default">{affirmation.emoji}</p>
                       <div className="bg-white/20 backdrop-blur-md p-4 rounded-2xl border border-white/30 shadow-lg">
                            <h2 className="text-white text-2xl md:text-3xl font-bold leading-tight drop-shadow-md font-hand">
                                "{affirmation.text}"
                            </h2>
                       </div>
                   </div>
                ) : null}
            </div>
        </div>

        {/* Action Button */}
        <button 
             onClick={loadAffirmation}
             disabled={loading}
             className="mt-8 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-black py-4 px-8 rounded-full shadow-[0_6px_0_rgb(161,98,7)] text-xl transition-all active:translate-y-2 active:shadow-none disabled:opacity-50 disabled:shadow-none disabled:translate-y-2 flex items-center gap-2"
           >
             <span>✨</span>
             <span>New Affirmation</span>
        </button>
      </div>
    </div>
  );
};

export default AffirmationMirror;
