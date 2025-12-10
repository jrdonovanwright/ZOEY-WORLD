
class AudioService {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  
  // Speech State
  private currentSpeechSource: AudioBufferSourceNode | null = null;

  // Music Scheduler State
  private isMusicPlaying: boolean = false;
  private nextNoteTime: number = 0;
  private timerID: number | null = null;
  private tempo: number = 130; // BPM
  private lookahead: number = 25.0; // ms
  private scheduleAheadTime: number = 0.1; // s

  private getContext(): AudioContext {
    if (!this.ctx) {
      // Initialize AudioContext on user interaction
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.stopSpeech();
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  // --- Speech Logic ---

  stopSpeech() {
    if (this.currentSpeechSource) {
      try {
        this.currentSpeechSource.stop();
      } catch(e) {}
      this.currentSpeechSource = null;
    }
    // Fallback for legacy browser TTS
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  async playEncodedAudio(base64String: string) {
    // Stop any currently playing speech/TTS
    this.stopSpeech();
    
    if (this.muted) return;

    try {
        const ctx = this.getContext();
        
        // 1. Decode Base64
        const binaryString = atob(base64String);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        // 2. Convert PCM (Int16) to AudioBuffer (Float32)
        // Gemini TTS output is typically 24kHz mono
        const sampleRate = 24000; 
        const dataInt16 = new Int16Array(bytes.buffer);
        const frameCount = dataInt16.length;
        
        const audioBuffer = ctx.createBuffer(1, frameCount, sampleRate);
        const channelData = audioBuffer.getChannelData(0);
        
        for (let i = 0; i < frameCount; i++) {
            // Normalize 16-bit integer to float [-1.0, 1.0]
            channelData[i] = dataInt16[i] / 32768.0;
        }

        // 3. Play
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        this.currentSpeechSource = source;
        source.start();
        
        return new Promise<void>((resolve) => {
            source.onended = () => {
                if (this.currentSpeechSource === source) {
                    this.currentSpeechSource = null;
                }
                resolve();
            };
        });
    } catch(e) {
        console.error("Error playing encoded audio:", e);
    }
  }

  // --- Background Music Logic ---

  startMusic() {
    if (this.isMusicPlaying) return;
    const ctx = this.getContext();
    this.isMusicPlaying = true;
    this.nextNoteTime = ctx.currentTime;
    this.scheduler();
  }

  stopMusic() {
    this.isMusicPlaying = false;
    if (this.timerID) {
      window.clearTimeout(this.timerID);
      this.timerID = null;
    }
  }

  private scheduler() {
    if (!this.isMusicPlaying) return;
    const ctx = this.getContext();
    
    // Schedule notes that fall within the lookahead window
    while (this.nextNoteTime < ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleBeat(this.nextNoteTime);
      // Advance time by a 16th note (1/4 of a beat)
      const secondsPerBeat = 60.0 / this.tempo;
      this.nextNoteTime += 0.25 * secondsPerBeat; 
    }
    
    this.timerID = window.setTimeout(() => this.scheduler(), this.lookahead);
  }

  // Variable to track 16th note index (0-15) for rhythm patterns
  private beatIndex: number = 0;

  private scheduleBeat(time: number) {
    if (this.muted) {
        // Keep the counter advancing even if muted so rhythm stays synced
        this.beatIndex = (this.beatIndex + 1) % 16;
        return;
    }

    const ctx = this.getContext();
    
    // Pattern: "Savannah Run" (Tribal House-ish)
    // 16 steps per bar. 
    // Kick: 0, 4, 8, 12 (Classic 4/4)
    // Shaker: Every step, alternating accents
    // Tom/Conga: Syncopated hits (2, 5, 11, 14)

    // Kick Drum
    if (this.beatIndex % 4 === 0) {
       this.playKick(time);
    }

    // Shaker (Hi-hat equivalent)
    // Accent on off-beats
    const volume = this.beatIndex % 2 === 0 ? 0.02 : 0.05;
    this.playShaker(time, volume);

    // Low Conga / Tom
    if (this.beatIndex === 2 || this.beatIndex === 5 || this.beatIndex === 11 || this.beatIndex === 14) {
        this.playConga(time, this.beatIndex === 2 ? 400 : 300); // Pitch variation
    }

    this.beatIndex = (this.beatIndex + 1) % 16;
  }

  private playKick(time: number) {
    try {
        const ctx = this.getContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);

        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);

        osc.start(time);
        osc.stop(time + 0.5);
    } catch(e) {}
  }

  private playShaker(time: number, vol: number) {
      try {
        const ctx = this.getContext();
        // Create noise buffer (doing it on the fly is cheap enough for this demo)
        const bufferSize = ctx.sampleRate * 0.05; // 50ms
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const gain = ctx.createGain();
        
        // Filter to make it sound more like a shaker (high pass)
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 5000;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        gain.gain.setValueAtTime(vol, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        
        noise.start(time);
      } catch(e) {}
  }

  private playConga(time: number, freq: number) {
      try {
        const ctx = this.getContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'triangle'; // Mellower than sine/saw
        osc.frequency.setValueAtTime(freq, time);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.5, time + 0.1);

        gain.gain.setValueAtTime(0.1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

        osc.start(time);
        osc.stop(time + 0.2);
      } catch(e) {}
  }

  // --- SFX Methods (Existing) ---

  // Short "Pop" for UI clicks
  playClick() {
    if (this.muted) return;
    try {
        const ctx = this.getContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.08);

        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

        osc.start();
        osc.stop(ctx.currentTime + 0.08);
    } catch (e) {
        // Ignore audio errors (usually strict autoplay policies)
    }
  }

  // Major Chord Arpeggio for success
  playSuccess() {
    if (this.muted) return;
    try {
        const ctx = this.getContext();
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C Major (C5, E5, G5, C6)
        
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.type = 'triangle';
            osc.frequency.value = freq;
            
            const startTime = ctx.currentTime + (i * 0.08);
            
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);
            
            osc.start(startTime);
            osc.stop(startTime + 0.4);
        });
    } catch (e) {}
  }

  // Distinct fanfare for level up
  playLevelUp() {
    if (this.muted) return;
    try {
        const ctx = this.getContext();
        // Fanfare: C G E C (High) - Triumphant and bright
        const notes = [523.25, 783.99, 659.25, 1046.50, 1567.98];
        
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            // Square wave for a more "gamey" / "trumpet" sound
            osc.type = 'square';
            osc.frequency.value = freq;
            
            const start = ctx.currentTime + i * 0.1;
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.05, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
            
            osc.start(start);
            osc.stop(start + 0.25);
        });
    } catch (e) {}
  }

  // Low buzzing sound for errors
  playError() {
    if (this.muted) return;
    try {
        const ctx = this.getContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.3);
        
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
  }

  // High frequency "sparkles"
  playMagic() {
    if (this.muted) return;
    try {
        const ctx = this.getContext();
        const count = 10;
        
        for (let i = 0; i < count; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.type = 'sine';
            // Random high frequencies
            osc.frequency.value = 1200 + Math.random() * 800; 
            
            const startTime = ctx.currentTime + (Math.random() * 0.3);
            
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.05, startTime + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);
            
            osc.start(startTime);
            osc.stop(startTime + 0.2);
        }
    } catch (e) {}
  }
  
  playPop() {
      if (this.muted) return;
      try {
        const ctx = this.getContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(200, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(800, ctx.currentTime + 0.1);

        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } catch(e) {}
  }

  // --- DRUM CIRCLE SOUNDS ---
  
  playDrum(type: 'bass' | 'tone' | 'slap' | 'rim') {
    if (this.muted) return;
    try {
        const ctx = this.getContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime;

        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'bass') {
            // Deep sine wave with pitch drop
            osc.frequency.setValueAtTime(150, t);
            osc.frequency.exponentialRampToValueAtTime(40, t + 0.3);
            gain.gain.setValueAtTime(0.8, t);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
            osc.start(t);
            osc.stop(t + 0.4);
        } else if (type === 'tone') {
            // Mid range open tone
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(300, t);
            osc.frequency.exponentialRampToValueAtTime(200, t + 0.15);
            gain.gain.setValueAtTime(0.6, t);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
            osc.start(t);
            osc.stop(t + 0.25);
        } else if (type === 'slap') {
            // High pitch + Noise
            osc.frequency.setValueAtTime(800, t);
            osc.frequency.exponentialRampToValueAtTime(600, t + 0.1);
            gain.gain.setValueAtTime(0.5, t);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
            osc.start(t);
            osc.stop(t + 0.15);
        } else if (type === 'rim') {
            // Sharp click
            osc.type = 'square';
            osc.frequency.setValueAtTime(1200, t);
            gain.gain.setValueAtTime(0.3, t);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
            osc.start(t);
            osc.stop(t + 0.05);
        }
    } catch (e) {}
  }
}

export const audioService = new AudioService();
