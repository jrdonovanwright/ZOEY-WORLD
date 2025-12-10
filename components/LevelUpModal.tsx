import React, { useEffect } from 'react';
import { audioService } from '../services/audioService';

interface Props {
  level: number;
  onClose: () => void;
}

const LevelUpModal: React.FC<Props> = ({ level, onClose }) => {
  useEffect(() => {
      audioService.playLevelUp();
  }, []);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-[3rem] p-8 text-center shadow-2xl border-8 border-yellow-400 animate-bounce-up relative overflow-hidden max-w-sm w-full mx-4">
        {/* Ray Background */}
        <div className="absolute inset-0 z-0 opacity-20 animate-spin-slow" style={{
            background: 'conic-gradient(from 0deg, #fbbf24 0deg 30deg, transparent 30deg 60deg, #fbbf24 60deg 90deg, transparent 90deg 120deg, #fbbf24 120deg 150deg, transparent 150deg 180deg, #fbbf24 180deg 210deg, transparent 210deg 240deg, #fbbf24 240deg 270deg, transparent 270deg 300deg, #fbbf24 300deg 330deg, transparent 330deg 360deg)'
        }}></div>
        
        <div className="relative z-10 flex flex-col items-center">
            <div className="text-7xl mb-4 filter drop-shadow-lg animate-bounce">🚀</div>
            <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-yellow-500 mb-2 drop-shadow-sm uppercase">Level Up!</h2>
            <div className="bg-yellow-100 px-6 py-2 rounded-full border-2 border-yellow-300 mb-8 transform rotate-2">
                <p className="text-3xl font-black text-orange-800">Level {level}</p>
            </div>
            <button 
                onClick={onClose}
                className="w-full bg-green-500 hover:bg-green-400 text-white text-xl font-black py-4 rounded-2xl shadow-[0_6px_0_rgb(21,128,61)] active:translate-y-1 active:shadow-none transition-all"
            >
                Let's Go!
            </button>
        </div>
      </div>
    </div>
  );
};

export default LevelUpModal;