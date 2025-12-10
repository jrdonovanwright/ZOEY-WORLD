
import { ParentSettings } from '../types';

const SETTINGS_KEY = 'ZOEY_PARENT_SETTINGS';

export const defaultSettings: ParentSettings = {
  childName: "Little Star",
  childAge: 6,
  voiceURI: '',
  notifications: true,
  backgroundMusic: true
};

export const getSettings = (): ParentSettings => {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
  } catch (e) {
    return defaultSettings;
  }
};

export const saveSettings = (settings: ParentSettings) => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
};

export const getPreferredVoice = (): SpeechSynthesisVoice | null => {
    const settings = getSettings();
    if (!settings.voiceURI) return null;
    
    const voices = window.speechSynthesis.getVoices();
    return voices.find(v => v.voiceURI === settings.voiceURI) || null;
};
