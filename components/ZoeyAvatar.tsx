
import React, { useEffect, useState } from 'react';

interface ZoeyProps {
  mood?: 'happy' | 'thinking' | 'speaking' | 'sad' | 'surprised' | 'excited';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const ZoeyAvatar: React.FC<ZoeyProps> = ({ mood = 'happy', size = 'md' }) => {
  const [blink, setBlink] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  
  // Subtle Idle Animations
  const [headTilt, setHeadTilt] = useState(0);
  const [eyebrowTwitch, setEyebrowTwitch] = useState(0);

  // Sizing logic (Tailwind mappings)
  const sizeClass = {
    sm: 'w-20 h-20',
    md: 'w-40 h-40',
    lg: 'w-56 h-56',
    xl: 'w-72 h-72'
  }[size];

  // Blinking logic
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      if (Math.random() > 0.7) { 
        setBlink(true);
        setTimeout(() => setBlink(false), 200);
      }
    }, 3500);
    return () => clearInterval(blinkInterval);
  }, []);

  // Alive/Idle Animation Logic
  useEffect(() => {
    let headTimeout: ReturnType<typeof setTimeout>;
    let browTimeout: ReturnType<typeof setTimeout>;

    if (mood === 'happy' || mood === 'thinking') {
        // Independent loop for head movement to feel organic (drifting)
        const loopHead = () => {
            // Random delay between 2s and 6s
            const delay = 2000 + Math.random() * 4000;
            headTimeout = setTimeout(() => {
                // Gentle tilt between -3 and 3 degrees
                const tilt = (Math.random() * 6) - 3;
                setHeadTilt(tilt);
                loopHead();
            }, delay);
        };

        // Independent loop for subtle facial ticks/expressions
        const loopBrow = () => {
             // Random delay between 3s and 8s
             const delay = 3000 + Math.random() * 5000;
             browTimeout = setTimeout(() => {
                 // 60% chance to twitch when loop triggers
                 if (Math.random() > 0.4) {
                    // Small negative offset raises eyebrows slightly
                    const twitch = -1 * (1 + Math.random()); 
                    setEyebrowTwitch(twitch);
                    // Return to normal quickly (300ms)
                    setTimeout(() => setEyebrowTwitch(0), 300);
                 }
                 loopBrow();
             }, delay);
        };

        // Start loops
        loopHead();
        loopBrow();
    } else {
        // Reset when not idle/happy
        setHeadTilt(0);
        setEyebrowTwitch(0);
    }

    return () => {
        clearTimeout(headTimeout);
        clearTimeout(browTimeout);
    };
  }, [mood]);

  // Speaking animation
  useEffect(() => {
    if (mood === 'speaking') {
      const talkInterval = setInterval(() => {
        setMouthOpen(prev => !prev);
      }, 150);
      return () => clearInterval(talkInterval);
    } else {
      setMouthOpen(false);
    }
  }, [mood]);

  // Interaction: Hover Effect
  const handleMouseEnter = () => {
      // Trigger a quick blink
      setBlink(true);
      setTimeout(() => setBlink(false), 200);

      // Trigger a subtle smile/mouth movement if not currently speaking
      if (mood !== 'speaking') {
          setMouthOpen(true);
          setTimeout(() => setMouthOpen(false), 600);
      }
  };

  // --- Dynamic Path Generators ---

  const getMouthPath = () => {
    switch (mood) {
      case 'speaking':
        return mouthOpen 
          ? "M 135,220 Q 150,245 165,220 Q 150,230 135,220 Z" 
          : "M 138,220 Q 150,224 162,220"; 
      case 'thinking': 
        return mouthOpen
          ? "M 142,220 Q 150,225 158,220 Z" // Small reaction
          : "M 142,220 Q 150,217 158,220"; 
      case 'surprised':
        return "M 140,220 Q 140,240 150,240 Q 160,240 160,220 Q 160,210 150,210 Q 140,210 140,220 Z"; 
      case 'excited':
        return "M 130,215 Q 150,255 170,215 Z"; 
      case 'sad':
         return "M 135,230 Q 150,220 165,230";
      case 'happy':
      default:
        return mouthOpen
          ? "M 132,220 Q 150,250 168,220 Z" // Open smile on hover
          : "M 132,220 Q 150,240 168,220"; 
    }
  };

  const getEyebrowPath = (side: 'left' | 'right') => {
    let yOffset = eyebrowTwitch;
    let curve = mood === 'sad' ? 6 : -6;

    if (mood === 'surprised' || mood === 'excited') {
        yOffset = -8;
    } else if (mood === 'thinking') {
        yOffset = 3;
    }
    
    const baseY = 160;
    
    if (side === 'left') return `M 115,${baseY + yOffset} Q 128,${baseY - 5 + yOffset + curve} 140,${baseY + yOffset}`;
    return `M 160,${baseY + yOffset} Q 172,${baseY - 5 + yOffset + curve} 185,${baseY + yOffset}`;
  };

  return (
    <div 
        className={`${sizeClass} relative mx-auto filter drop-shadow-xl transition-transform duration-300 hover:scale-105 cursor-pointer`}
        onMouseEnter={handleMouseEnter}
    >
      <svg 
        viewBox="0 0 300 350" 
        className="w-full h-full overflow-visible transition-transform duration-1000 ease-in-out"
        style={{ transform: `rotate(${headTilt}deg)` }}
      >
        <defs>
          {/* Skin Gradient - Warmer, richer tones */}
          <radialGradient id="skin3D" cx="40%" cy="35%" r="60%" fx="30%" fy="30%">
            <stop offset="0%" stopColor="#BCAAA4" /> {/* Highlight (shiny) */}
            <stop offset="20%" stopColor="#8D6E63" /> {/* Midtone */}
            <stop offset="100%" stopColor="#4E342E" /> {/* Shadow */}
          </radialGradient>

          {/* Hair Gradient - Textured Black/Brown */}
          <linearGradient id="hair3D" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3E2723" />
            <stop offset="50%" stopColor="#1a1a1a" />
            <stop offset="100%" stopColor="#000000" />
          </linearGradient>

          {/* Puff Gradient - Radial for volume */}
          <radialGradient id="hairPuff" cx="35%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#5D4037" /> 
            <stop offset="50%" stopColor="#261612" />
            <stop offset="100%" stopColor="#000000" />
          </radialGradient>

          {/* Shirt Gradient */}
          <linearGradient id="shirtGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFB74D" />
            <stop offset="100%" stopColor="#F57C00" />
          </linearGradient>

          {/* Bead Gradients for hair ties */}
          <radialGradient id="tieGold" cx="30%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#FFF9C4" />
            <stop offset="100%" stopColor="#FBC02D" />
          </radialGradient>
          
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="2" />
            <feOffset dx="1" dy="2" result="offsetblur" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.3" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* --- Hair Puffs (Behind Head) --- */}
        <g filter="url(#softShadow)">
             {/* Left Puff */}
             <circle cx="80" cy="115" r="55" fill="url(#hairPuff)" />
             {/* Right Puff */}
             <circle cx="220" cy="115" r="55" fill="url(#hairPuff)" />
        </g>

        {/* --- Neck --- */}
        <path d="M 125,260 L 125,300 L 175,300 L 175,260 Z" fill="#4E342E" />
        <path d="M 125,260 L 125,300 L 175,300 L 175,260 Z" fill="url(#skin3D)" opacity="0.8" />

        {/* --- Shirt --- */}
        <path d="M 90,300 Q 150,330 210,300 L 210,350 L 90,350 Z" fill="url(#shirtGrad)" filter="url(#softShadow)" />
        {/* Collar */}
        <path d="M 125,300 Q 150,320 175,300" stroke="#EF6C00" strokeWidth="3" fill="none" />

        {/* --- Head Base --- */}
        <ellipse cx="150" cy="170" rx="75" ry="85" fill="url(#skin3D)" filter="url(#softShadow)" />
        
        {/* --- Hair (Scalp Cap) --- */}
        {/* Smoother round hairline for afro puffs style */}
        <path d="M 76,160 C 76,90 224,90 224,160 C 224,180 215,190 215,160 C 215,110 85,110 85,160 C 85,190 76,180 76,160 Z" fill="url(#hair3D)" />
        
        {/* Hair Ties (Connecting Puffs to Head) */}
        <ellipse cx="82" cy="150" rx="15" ry="10" fill="url(#tieGold)" filter="url(#softShadow)" />
        <ellipse cx="218" cy="150" rx="15" ry="10" fill="url(#tieGold)" filter="url(#softShadow)" />

        {/* Baby Hairs / Edges */}
        <g opacity="0.8">
             <path d="M 100,105 Q 105,115 110,105" stroke="#1a1a1a" strokeWidth="2" fill="none" />
             <path d="M 190,105 Q 195,115 200,105" stroke="#1a1a1a" strokeWidth="2" fill="none" />
             <path d="M 145,95 Q 150,105 155,95" stroke="#1a1a1a" strokeWidth="2" fill="none" />
        </g>

        {/* --- Facial Features --- */}
        
        {/* Ears */}
        <g transform="translate(0, 10)">
            <ellipse cx="76" cy="170" rx="10" ry="14" fill="#4E342E" />
            <ellipse cx="78" cy="170" rx="8" ry="12" fill="url(#skin3D)" />
            <ellipse cx="224" cy="170" rx="10" ry="14" fill="#4E342E" />
            <ellipse cx="222" cy="170" rx="8" ry="12" fill="url(#skin3D)" />
        </g>

        {/* Cheeks (Blush) */}
        <ellipse cx="115" cy="210" rx="14" ry="8" fill="#FF7043" opacity="0.2" />
        <ellipse cx="185" cy="210" rx="14" ry="8" fill="#FF7043" opacity="0.2" />

        {/* Eyebrows */}
        <path d={getEyebrowPath('left')} stroke="#281912" strokeWidth="5" fill="none" strokeLinecap="round" className="transition-all duration-300" />
        <path d={getEyebrowPath('right')} stroke="#281912" strokeWidth="5" fill="none" strokeLinecap="round" className="transition-all duration-300" />

        {/* Eyes */}
        <g>
           {/* Left Eye */}
           {!blink && (
             <>
               <circle cx="122" cy="180" r="16" fill="#FFFFFF" />
               <circle cx="122" cy="180" r="10" fill="#3E2723" />
               <circle cx="122" cy="180" r="5" fill="#000000" />
               <circle cx="125" cy="176" r="4" fill="#FFFFFF" opacity="0.8" />
             </>
           )}
           {/* Left Eyelid (Blink State) */}
           {blink && <path d="M 106,180 Q 122,190 138,180" stroke="#3E2723" strokeWidth="4" fill="none" strokeLinecap="round" />}
        </g>

        <g>
           {/* Right Eye */}
           {!blink && (
             <>
               <circle cx="178" cy="180" r="16" fill="#FFFFFF" />
               <circle cx="178" cy="180" r="10" fill="#3E2723" />
               <circle cx="178" cy="180" r="5" fill="#000000" />
               <circle cx="181" cy="176" r="4" fill="#FFFFFF" opacity="0.8" />
             </>
           )}
           {/* Right Eyelid (Blink State) */}
           {blink && <path d="M 162,180 Q 178,190 194,180" stroke="#3E2723" strokeWidth="4" fill="none" strokeLinecap="round" />}
        </g>

        {/* Nose */}
        <path d="M 142,200 Q 150,208 158,200" stroke="#4E342E" strokeWidth="3" fill="none" strokeLinecap="round" />
        
        {/* Mouth */}
        <path 
          d={getMouthPath()} 
          fill={(mood === 'excited' || (mood === 'speaking' && mouthOpen) || (mouthOpen && mood !== 'thinking') || mood === 'surprised') ? "#5D4037" : "none"} 
          stroke="#3E2723" 
          strokeWidth="4" 
          strokeLinecap="round" 
          strokeLinejoin="round"
          className="transition-all duration-300"
        />
        {/* Tongue detail for open mouth */}
        {(mood === 'excited' || (mood === 'speaking' && mouthOpen) || (mouthOpen && mood === 'happy')) && (
             <path d="M 145,240 Q 150,245 155,240" stroke="none" fill="#E57373" opacity="0.9" /> 
        )}

      </svg>
    </div>
  );
};

export default ZoeyAvatar;
