
import React, { useState, useEffect } from 'react';
import { ParentSettings, UserProfile } from '../types';
import { getSettings, saveSettings } from '../services/settingsService';
import { audioService } from '../services/audioService';
import { generateParentInsight } from '../services/geminiService';

interface Props {
  user: UserProfile;
  onBack: () => void;
  onUpdateUser: (name: string, age: number) => void;
}

const ParentDashboard: React.FC<Props> = ({ user, onBack, onUpdateUser }) => {
  const [isLocked, setIsLocked] = useState(true);
  const [gateAnswer, setGateAnswer] = useState('');
  const [gateProblem] = useState(() => {
      const a = Math.floor(Math.random() * 5) + 1;
      const b = Math.floor(Math.random() * 5) + 1;
      return { q: `${a} + ${b}`, a: a + b };
  });

  const [settings, setSettings] = useState<ParentSettings>(getSettings());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Progress Stats
  const [stats, setStats] = useState({
      gardenLevel: '1',
      marketDifficulty: 'Easy',
      rhymeDiff: 'Easy',
      rhymeStreak: '0',
      runnerScore: '0',
      phonicsLevel: '1',
      beadLevel: '1',
      drumLevel: '1',
      constellationLevel: '1',
      blockScore: '0',
  });

  // AI Insight State
  const [insight, setInsight] = useState<{summary: string, activityTip: string} | null>(null);
  const [loadingInsight, setLoadingInsight] = useState(false);

  // Load voices & Stats
  useEffect(() => {
      const loadVoices = () => {
          const vs = window.speechSynthesis.getVoices();
          setVoices(vs);
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;

      // Load Stats based on current user
      const name = user.name;
      setStats({
          gardenLevel: localStorage.getItem(`ZOEY_GARDEN_LEVEL_${name}`) || '1',
          marketDifficulty: localStorage.getItem(`ZOEY_MARKET_DIFF_${name}`) || 'Easy',
          rhymeDiff: localStorage.getItem(`ZOEY_RHYME_DIFF_${name}`) || 'Easy',
          rhymeStreak: localStorage.getItem(`ZOEY_RHYME_STREAK_${name}`) || '0',
          runnerScore: localStorage.getItem(`ZOEY_RUNNER_HIGHSCORE_${name}`) || '0',
          phonicsLevel: localStorage.getItem(`ZOEY_PHONICS_LEVEL_${name}`) || '1',
          beadLevel: localStorage.getItem(`ZOEY_BEAD_LEVEL_${name}`) || '1',
          drumLevel: localStorage.getItem(`ZOEY_DRUM_LEVEL_${name}`) || '1',
          constellationLevel: localStorage.getItem(`ZOEY_CONSTELLATION_LEVEL_${name}`) || '1',
          blockScore: localStorage.getItem(`ZOEY_BLOCK_HIGHSCORE_${name}`) || '0',
      });

      return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, [user.name]);

  const handleGateSubmit = () => {
      if (parseInt(gateAnswer) === gateProblem.a) {
          setIsLocked(false);
          audioService.playSuccess();
      } else {
          audioService.playError();
          setGateAnswer('');
      }
  };

  const handleSave = () => {
      saveSettings(settings);
      onUpdateUser(settings.childName, settings.childAge);
      audioService.playSuccess();
      onBack();
  };

  const handleTestVoice = (voiceURI: string) => {
      const voice = voices.find(v => v.voiceURI === voiceURI);
      if (voice) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(`Hi, I'm Zoey. This is how I sound.`);
          u.voice = voice;
          window.speechSynthesis.speak(u);
      }
  };

  const fetchInsight = async () => {
      setLoadingInsight(true);
      try {
          const data = await generateParentInsight(user.name, stats);
          setInsight(data);
      } catch (e) {
          console.error("Failed to get insight", e);
      } finally {
          setLoadingInsight(false);
      }
  };

  if (isLocked) {
      return (
          <div className="h-full flex flex-col items-center justify-center bg-slate-800 p-6 text-white">
              <div className="bg-slate-700 p-8 rounded-3xl shadow-2xl max-w-xs w-full text-center border border-slate-600">
                  <div className="text-4xl mb-4">🔒</div>
                  <h2 className="text-xl font-bold mb-2">Parent Gate</h2>
                  <p className="text-slate-300 mb-6 text-sm">Please solve this to enter settings:</p>
                  <div className="text-3xl font-black mb-4 font-mono bg-slate-900 py-2 rounded-lg">{gateProblem.q} = ?</div>
                  
                  <div className="flex gap-2">
                      <input 
                          type="number" 
                          value={gateAnswer}
                          onChange={(e) => setGateAnswer(e.target.value)}
                          className="w-full p-3 rounded-xl bg-slate-900 text-white font-bold text-center outline-none border-2 border-slate-500 focus:border-blue-400"
                          placeholder="#"
                      />
                      <button 
                          onClick={handleGateSubmit}
                          className="bg-blue-500 text-white px-6 rounded-xl font-bold shadow-lg active:translate-y-1"
                      >
                          Go
                      </button>
                  </div>
                  <button onClick={onBack} className="mt-6 text-slate-400 hover:text-white text-sm underline">Cancel</button>
              </div>
          </div>
      );
  }

  return (
    <div className="h-full flex flex-col bg-slate-50 font-nunito">
      {/* Header */}
      <div className="bg-white p-4 shadow-sm flex justify-between items-center z-10">
         <button onClick={onBack} className="text-slate-500 font-bold">Cancel</button>
         <h1 className="font-black text-slate-800 text-lg">Parent Settings</h1>
         <button onClick={handleSave} className="text-blue-600 font-bold">Save</button>
      </div>

      {/* Form */}
      <div className="flex-1 overflow-y-auto p-6">
          
          {/* Section: Child Profile */}
          <div className="mb-8">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3">Child Profile</h3>
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                  <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Name</label>
                      <input 
                        type="text" 
                        value={settings.childName}
                        onChange={(e) => setSettings({...settings, childName: e.target.value})}
                        className="w-full p-3 bg-slate-50 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-200"
                      />
                  </div>
                  <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Age</label>
                      <input 
                        type="number" 
                        value={settings.childAge}
                        onChange={(e) => setSettings({...settings, childAge: parseInt(e.target.value) || 0})}
                        className="w-full p-3 bg-slate-50 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-200"
                      />
                  </div>
              </div>
          </div>

          {/* Section: Progress Report (NEW) */}
          <div className="mb-8">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3">Progress Report</h3>
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                      <span className="text-slate-600 font-bold flex items-center gap-2">
                          <span className="text-xl">⭐</span> Total Stars
                      </span>
                      <span className="text-2xl font-black text-orange-500">{user.stars}</span>
                  </div>
                  
                  <div className="space-y-3 mb-6">
                      <StatRow label="Word Garden" value={`Level ${stats.gardenLevel}`} color="bg-green-100 text-green-800" />
                      <StatRow label="Block Blast" value={`High: ${stats.blockScore}`} color="bg-teal-100 text-teal-800" />
                      <StatRow label="Math Market" value={stats.marketDifficulty} color="bg-orange-100 text-orange-800 uppercase" />
                      <StatRow label="Rhyme Time" value={`${stats.rhymeDiff} (Streak: ${stats.rhymeStreak})`} color="bg-purple-100 text-purple-800 capitalize" />
                      <StatRow label="Savannah Sprint" value={`High Score: ${stats.runnerScore}`} color="bg-amber-100 text-amber-800" />
                      <StatRow label="Phonics Pot" value={`Level ${stats.phonicsLevel}`} color="bg-blue-100 text-blue-800" />
                      <StatRow label="Bead Builder" value={`Level ${stats.beadLevel}`} color="bg-yellow-100 text-yellow-800" />
                      <StatRow label="Drum Circle" value={`Level ${stats.drumLevel}`} color="bg-red-100 text-red-800" />
                      <StatRow label="Constellations" value={`Level ${stats.constellationLevel}`} color="bg-indigo-100 text-indigo-800" />
                  </div>

                  {/* AI Insight Section */}
                  {!insight ? (
                      <button 
                        onClick={fetchInsight}
                        disabled={loadingInsight}
                        className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white py-3 rounded-xl font-bold shadow-md active:scale-95 transition-all flex justify-center items-center gap-2"
                      >
                        {loadingInsight ? (
                            <>
                                <span className="animate-spin">✨</span> Analyzing...
                            </>
                        ) : (
                            <>
                                <span>✨</span> Get Zoey's Report
                            </>
                        )}
                      </button>
                  ) : (
                      <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100 animate-fade-in-up">
                          <div className="flex justify-between items-start mb-2">
                              <h4 className="text-indigo-900 font-black text-sm uppercase tracking-wide">Zoey says:</h4>
                              <button onClick={() => setInsight(null)} className="text-xs text-indigo-400 font-bold">Refresh</button>
                          </div>
                          <p className="text-indigo-800 text-sm mb-3 leading-relaxed">{insight.summary}</p>
                          <div className="bg-white rounded-lg p-3 border border-indigo-100">
                              <span className="text-xs font-bold text-orange-500 uppercase block mb-1">Offline Activity Tip:</span>
                              <p className="text-gray-600 text-sm">{insight.activityTip}</p>
                          </div>
                      </div>
                  )}
              </div>
          </div>

          {/* Section: Voice */}
          <div className="mb-8">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3">Zoey's Voice</h3>
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
                  <label className="block text-sm font-bold text-slate-700 mb-2">Select System Voice</label>
                  <select 
                    value={settings.voiceURI}
                    onChange={(e) => {
                        setSettings({...settings, voiceURI: e.target.value});
                        handleTestVoice(e.target.value);
                    }}
                    className="w-full p-3 bg-slate-50 rounded-xl font-bold text-slate-800 outline-none mb-2 text-sm"
                  >
                      <option value="">Default Device Voice</option>
                      {voices.map(v => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                              {v.name} ({v.lang})
                          </option>
                      ))}
                  </select>
                  <p className="text-xs text-slate-400">Zoey will speak using this voice in all games.</p>
              </div>
          </div>

          {/* Section: Preferences */}
          <div className="mb-8">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3">Preferences</h3>
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                  <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-700">Notifications</span>
                      <button 
                        onClick={() => setSettings({...settings, notifications: !settings.notifications})}
                        className={`w-12 h-6 rounded-full relative transition-colors ${settings.notifications ? 'bg-green-500' : 'bg-slate-300'}`}
                      >
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.notifications ? 'left-7' : 'left-1'}`}></div>
                      </button>
                  </div>
                  <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-700">Background Music</span>
                      <button 
                        onClick={() => setSettings({...settings, backgroundMusic: !settings.backgroundMusic})}
                        className={`w-12 h-6 rounded-full relative transition-colors ${settings.backgroundMusic ? 'bg-green-500' : 'bg-slate-300'}`}
                      >
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.backgroundMusic ? 'left-7' : 'left-1'}`}></div>
                      </button>
                  </div>
              </div>
          </div>

      </div>
    </div>
  );
};

const StatRow: React.FC<{label: string, value: string, color: string}> = ({label, value, color}) => (
    <div className="flex justify-between items-center">
        <span className="text-slate-600 font-bold text-sm">{label}</span>
        <span className={`${color} text-xs font-bold px-2 py-1 rounded-full`}>
            {value}
        </span>
    </div>
);

export default ParentDashboard;
