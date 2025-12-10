
import React, { useState, useEffect } from 'react';
import { AppScreen, UserProfile } from './types';
import ZoeyAvatar from './components/ZoeyAvatar';
import MathMarket from './modules/MathMarket';
import MathRunner from './modules/MathRunner';
import AffirmationMirror from './modules/AffirmationMirror';
import WordGarden from './modules/WordGarden';
import CreativeCorner from './modules/CreativeCorner';
import DrumCircle from './modules/DrumCircle';
import PhonicsPot from './modules/PhonicsPot';
import BeadBuilder from './modules/BeadBuilder';
import ConstellationTracer from './modules/ConstellationTracer';
import BlockBlast from './modules/BlockBlast';
import ParentDashboard from './modules/ParentDashboard';
import { audioService } from './services/audioService';
import { getSettings, saveSettings } from './services/settingsService';

const App = () => {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(AppScreen.ONBOARDING);
  
  // Initialize user from LocalStorage based on last used settings
  const [user, setUser] = useState<UserProfile>(() => {
      const settings = getSettings();
      const savedUser = localStorage.getItem(`ZOEY_PROFILE_${settings.childName}`);
      if (savedUser) {
          try {
              return JSON.parse(savedUser);
          } catch (e) {
              console.error("Failed to parse user profile", e);
          }
      }
      return {
        name: settings.childName || "Little Star",
        age: settings.childAge || 6,
        avatarId: "default",
        stars: 0
      };
  });

  const [muted, setMuted] = useState(audioService.isMuted());

  // Persist User Profile whenever it changes
  useEffect(() => {
      if (user && user.name) {
          localStorage.setItem(`ZOEY_PROFILE_${user.name}`, JSON.stringify(user));
          // Also update global settings to remember this was the last user
          const currentSettings = getSettings();
          if (currentSettings.childName !== user.name) {
            saveSettings({ ...currentSettings, childName: user.name, childAge: user.age });
          }
      }
  }, [user]);

  const handleNavigation = (screen: AppScreen) => {
    audioService.playClick();
    setCurrentScreen(screen);
  };

  const handleOnboardingComplete = (name: string, age: number) => {
    audioService.playSuccess();
    handleUpdateUser(name, age);
    setCurrentScreen(AppScreen.HOME);
  };

  const handleUpdateUser = (name: string, age: number) => {
      // Check if we are switching to an existing user
      const savedUser = localStorage.getItem(`ZOEY_PROFILE_${name}`);
      if (savedUser) {
          try {
              const parsed = JSON.parse(savedUser);
              setUser({ ...parsed, age }); // Update age just in case
          } catch (e) {
              setUser({ name, age, avatarId: "default", stars: 0 });
          }
      } else {
          // If renaming current user, preserve stars? 
          // For simplicity in "Each User" mode, new name = new profile unless matched.
          // If we want to rename the current user, we'd need a specific "rename" action.
          // Here we assume switching users or creating new.
          setUser({ name, age, avatarId: "default", stars: 0 });
      }
  };

  const toggleMute = () => {
      const isMuted = audioService.toggleMute();
      setMuted(isMuted);
      if (!isMuted) audioService.playClick();
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case AppScreen.ONBOARDING:
        return <Onboarding onComplete={handleOnboardingComplete} />;
      case AppScreen.MATH_MARKET:
        return <MathMarket userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.MATH_RUNNER:
        return <MathRunner userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.AFFIRMATION_MIRROR:
        return <AffirmationMirror onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.WORD_GARDEN:
        return <WordGarden userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.CREATIVE_CORNER:
        return <CreativeCorner userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.DRUM_CIRCLE:
        return <DrumCircle userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.PHONICS_POT:
        return <PhonicsPot userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.BEAD_BUILDER:
        return <BeadBuilder userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.CONSTELLATION_TRACER:
        return <ConstellationTracer userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.BLOCK_BLAST:
        return <BlockBlast userName={user.name} addStars={(amt) => setUser(prev => ({...prev, stars: prev.stars + amt}))} onBack={() => handleNavigation(AppScreen.HOME)} />;
      case AppScreen.PARENT_DASHBOARD:
        return <ParentDashboard user={user} onBack={() => handleNavigation(AppScreen.HOME)} onUpdateUser={handleUpdateUser} />;
      case AppScreen.HOME:
      default:
        return <Dashboard user={user} onNavigate={handleNavigation} isMuted={muted} onToggleMute={toggleMute} />;
    }
  };

  return (
    <div className="h-[100dvh] w-full max-w-md mx-auto bg-white shadow-2xl overflow-hidden relative">
        {renderScreen()}
    </div>
  );
};

/* --- Sub Components for Layout --- */

const Onboarding: React.FC<{ onComplete: (name: string, age: number) => void }> = ({ onComplete }) => {
    const [name, setName] = useState("Little Star");
    
    return (
        <div className="h-full flex flex-col items-center justify-center relative overflow-hidden bg-gradient-to-br from-amber-300 via-orange-200 to-yellow-100">
            
            {/* Animated Background Blobs */}
            <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[50%] bg-yellow-400/30 rounded-full blur-3xl animate-pulse"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[40%] bg-orange-400/20 rounded-full blur-3xl animate-bounce-slow"></div>
            
            {/* Content */}
            <div className="relative z-10 flex flex-col items-center text-center p-8 w-full max-w-md">
                
                {/* Avatar Container with Glow */}
                <div className="relative mb-8 transform hover:scale-105 transition-transform duration-500">
                    <div className="absolute inset-0 bg-white/40 blur-2xl rounded-full scale-110"></div>
                    <ZoeyAvatar mood="excited" size="xl" />
                </div>

                <h1 className="text-5xl font-black text-orange-900 mb-3 drop-shadow-sm tracking-tight font-fredoka animate-fade-in-up">
                    Hi, I'm Zoey!
                </h1>
                
                <p className="text-orange-800/70 text-xl font-bold mb-8 font-nunito max-w-[220px] leading-tight animate-fade-in-up delay-100">
                    What is your name?
                </p>
                
                <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full max-w-xs mb-8 p-4 text-center text-2xl font-black text-orange-900 bg-white/60 backdrop-blur-sm rounded-2xl border-2 border-white outline-none focus:ring-4 ring-orange-300/50 placeholder-orange-300"
                    placeholder="Your Name"
                />

                <button 
                    onClick={() => onComplete(name || "Little Star", 6)}
                    className="w-full bg-white/80 backdrop-blur-md hover:bg-white text-orange-600 hover:text-orange-700 font-black py-5 rounded-3xl text-2xl shadow-[0_8px_20px_rgba(234,88,12,0.15)] transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 border-2 border-white animate-fade-in-up delay-200"
                >
                    <span>Let's Play</span>
                    <span className="animate-bounce">🚀</span>
                </button>
            </div>
        </div>
    );
};

const Dashboard: React.FC<{ 
    user: UserProfile, 
    onNavigate: (screen: AppScreen) => void, 
    isMuted: boolean,
    onToggleMute: () => void 
}> = ({ user, onNavigate, isMuted, onToggleMute }) => {
    return (
        <div className="h-full flex flex-col bg-orange-50 relative">
            {/* Top Bar */}
            <div className="p-6 flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-orange-900">Hi, {user.name}!</h1>
                    <p className="text-orange-700">Ready to learn?</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={onToggleMute} className="w-10 h-10 flex items-center justify-center bg-white rounded-full shadow text-orange-600">
                        {isMuted ? '🔇' : '🔊'}
                    </button>
                    <button onClick={() => onNavigate(AppScreen.PARENT_DASHBOARD)} className="w-10 h-10 flex items-center justify-center bg-white rounded-full shadow text-orange-600">
                        ⚙️
                    </button>
                </div>
            </div>

            {/* Stars Bar */}
            <div className="px-6 mb-4">
                 <div className="flex items-center bg-white px-4 py-2 rounded-full shadow border border-orange-200 w-fit">
                    <span className="text-xl mr-2">⭐</span>
                    <span className="font-bold text-orange-600 text-lg">{user.stars}</span>
                </div>
            </div>

            {/* Zoey Greeting */}
            <div className="flex flex-col items-center mb-6">
                <ZoeyAvatar mood="happy" size="md" />
                <div className="bg-white p-3 rounded-xl rounded-tl-none shadow-md mt-2 border border-orange-100 max-w-[200px]">
                    <p className="text-sm text-center text-gray-600">Tap a button below to start an adventure!</p>
                </div>
            </div>

            {/* Menu Grid */}
            <div className="flex-1 bg-white rounded-t-[40px] shadow-[0_-4px_20px_rgba(0,0,0,0.05)] p-8 overflow-y-auto">
                <div className="grid gap-6">
                    <MenuCard 
                        title="Block Blast" 
                        desc="Build & clear blocks!" 
                        color="bg-teal-100" 
                        textColor="text-teal-800"
                        icon="🧱"
                        onClick={() => onNavigate(AppScreen.BLOCK_BLAST)}
                    />
                    <MenuCard 
                        title="Phonics Pot" 
                        desc="Cook word soup!" 
                        color="bg-blue-100" 
                        textColor="text-blue-800"
                        icon="🍲"
                        onClick={() => onNavigate(AppScreen.PHONICS_POT)}
                    />
                    <MenuCard 
                        title="Bead Builder" 
                        desc="Make jewelry patterns" 
                        color="bg-yellow-100" 
                        textColor="text-yellow-800"
                        icon="📿"
                        onClick={() => onNavigate(AppScreen.BEAD_BUILDER)}
                    />
                    <MenuCard 
                        title="Constellations" 
                        desc="Trace the stars" 
                        color="bg-indigo-100" 
                        textColor="text-indigo-800"
                        icon="✨"
                        onClick={() => onNavigate(AppScreen.CONSTELLATION_TRACER)}
                    />
                     <MenuCard 
                        title="Savannah Sprint" 
                        desc="Run & solve math!" 
                        color="bg-amber-100" 
                        textColor="text-amber-800"
                        icon="🐆"
                        onClick={() => onNavigate(AppScreen.MATH_RUNNER)}
                    />
                    <MenuCard 
                        title="The Math Market" 
                        desc="Shop for Sunday dinner" 
                        color="bg-green-100" 
                        textColor="text-green-800"
                        icon="🥦"
                        onClick={() => onNavigate(AppScreen.MATH_MARKET)}
                    />
                    <MenuCard 
                        title="Zoey's Drum Circle" 
                        desc="Follow the rhythm!" 
                        color="bg-red-100" 
                        textColor="text-red-800"
                        icon="🥁"
                        onClick={() => onNavigate(AppScreen.DRUM_CIRCLE)}
                    />
                    <MenuCard 
                        title="Rhyme Time" 
                        desc="Paint with words" 
                        color="bg-purple-100" 
                        textColor="text-purple-800"
                        icon="🎨"
                        onClick={() => onNavigate(AppScreen.CREATIVE_CORNER)}
                    />
                    <MenuCard 
                        title="Word Garden" 
                        desc="Grow your reading skills" 
                        color="bg-sky-100" 
                        textColor="text-sky-800"
                        icon="🌻"
                        onClick={() => onNavigate(AppScreen.WORD_GARDEN)}
                    />
                    <MenuCard 
                        title="Mirror Mirror" 
                        desc="Daily affirmations" 
                        color="bg-pink-100" 
                        textColor="text-pink-800"
                        icon="✨"
                        onClick={() => onNavigate(AppScreen.AFFIRMATION_MIRROR)}
                    />
                </div>
            </div>
        </div>
    );
};

const MenuCard: React.FC<{ title: string, desc: string, color: string, textColor: string, icon: string, onClick: () => void }> = ({ 
    title, desc, color, textColor, icon, onClick 
}) => (
    <button 
        onClick={onClick}
        className={`w-full ${color} p-6 rounded-3xl flex items-center text-left transition-transform active:scale-95 border-b-4 border-transparent hover:border-black/10`}
    >
        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-sm mr-4">
            {icon}
        </div>
        <div>
            <h3 className={`text-xl font-bold ${textColor}`}>{title}</h3>
            <p className={`text-sm ${textColor} opacity-80`}>{desc}</p>
        </div>
    </button>
);

export default App;
