
import { GoogleGenAI, Type } from "@google/genai";

const getAiClient = () => {
  // In a real build, this comes from process.env.API_KEY
  // For this demo, we assume the environment is set up correctly by the runner
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found");
  }
  return new GoogleGenAI({ apiKey });
};

/* --- TTS --- */

export const generateSpeech = async (text: string, voice: string = 'Kore') => {
  const ai = getAiClient();
  
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: { parts: [{ text }] },
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
    },
  });

  // The response contains base64 encoded PCM audio
  return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
};

/* --- Math Market --- */

export const generateMathProblem = async (difficulty: 'easy' | 'medium' | 'hard') => {
  const ai = getAiClient();

  // Adjusted for Kindergarten - 1st Grade
  let gradeLevel = "Kindergarten (Age 5-6)";
  let constraints = "Numbers 0-10. Simple addition (sum <= 10) or subtraction (within 10).";
  
  if (difficulty === 'medium') {
      gradeLevel = "Late Kindergarten / Early 1st Grade";
      constraints = "Numbers 0-15. Addition and subtraction within 15.";
  }
  if (difficulty === 'hard') {
      gradeLevel = "1st Grade";
      constraints = "Numbers 0-20. Addition and subtraction within 20. Simple word problems.";
  }

  const prompt = `
    Create a math word problem for a child. 
    Target Audience: ${gradeLevel}.
    Constraints: ${constraints}
    Context: A vibrant African marketplace or a Sunday family dinner.
    Use culturally relevant items (e.g., plantains, beads, drums, yams, spices, fabrics).
    
    IMPORTANT: 
    - "question" MUST be the numeric equation ONLY (e.g., "5 + 3" or "10 - 2"). Do not include the answer.
    - "narrative" MUST be the full word problem story containing the numbers (e.g., "Auntie has 5 yams and buys 3 more.").
    - "correctAnswer" must be the result.
    - "options" must be an array of 4 distinct numbers including the correct answer.
    - "item" is the name of the item.
    - "itemEmoji" is a single emoji char.
    - "explanation" should be simple and encouraging.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          narrative: { type: Type.STRING, description: "The full word problem story." },
          question: { type: Type.STRING, description: "The numeric equation (e.g. 5 + 3). No text." },
          correctAnswer: { type: Type.NUMBER },
          options: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          item: { type: Type.STRING, description: "The name of the item being counted" },
          itemEmoji: { type: Type.STRING, description: "A single emoji representing the item" },
          explanation: { type: Type.STRING, description: "Conversational walkthrough of the answer" }
        },
        required: ["narrative", "question", "correctAnswer", "options", "item", "itemEmoji", "explanation"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

/* --- Affirmation Mirror --- */

export const getAffirmation = async () => {
  const ai = getAiClient();
  
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: "Generate a short, powerful 'I am' affirmation for a Black child to build self-esteem. Return JSON with text and a matching emoji.",
    config: {
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                text: { type: Type.STRING },
                emoji: { type: Type.STRING }
            }
        }
    }
  });
  
  return JSON.parse(response.text || "{}");
};

/* --- Word Garden --- */

export const generateSightWordRound = async (difficulty: 'easy' | 'medium' | 'hard' = 'easy') => {
  const ai = getAiClient();
  
  let levelDesc = "Pre-K Dolch List (e.g., THE, TO, AND, A, I)";
  if (difficulty === 'medium') levelDesc = "Kindergarten Dolch List (e.g., LIKE, HE, SHE, PLAY, RUN)";
  if (difficulty === 'hard') levelDesc = "1st Grade Dolch List (e.g., AFTER, AGAIN, COULD, KNOW)";

  const prompt = `
    Generate a sight word challenge for a child (Age 4-7). Difficulty: ${difficulty} (${levelDesc}).
    Select one common high-frequency sight word as the target.
    Provide 2 distractor words that look somewhat similar (e.g. if target is "THE", distractors could be "SHE", "THEY").
    Provide a simple context sentence using the target word.
    Provide a helpful, specific clue about the word's **meaning**. 
    Make it sound like a gentle riddle.
    Example for 'BLUE': 'It is the color of the clear sky.' 
    Example for 'PLAY': 'You do this with your toys.'
    IMPORTANT: The clue must NOT contain the target word itself.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          targetWord: { type: Type.STRING },
          distractors: { type: Type.ARRAY, items: { type: Type.STRING } },
          contextSentence: { type: Type.STRING },
          hint: { type: Type.STRING, description: "A simple meaning-based clue for a child" }
        },
        required: ["targetWord", "distractors", "contextSentence", "hint"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

/* --- Creative Corner (Rhyme Game) --- */

export const generateRhymeTarget = async (difficulty: 'easy' | 'medium' | 'hard' = 'easy') => {
    const ai = getAiClient();
    
    // Constraints for K-1
    let complexity = "Simple, 3-letter CVC words (e.g. CAT, DOG, SUN, HAT)";
    if (difficulty === 'medium') complexity = "Common 4-letter words (e.g. FROG, STAR, BALL, FISH)";
    if (difficulty === 'hard') complexity = "Simple long-vowel words (e.g. RAIN, SNOW, CAKE, BOAT)";

    const prompt = `
        Generate a word for a rhyming game for a 5-6 year old. Difficulty: ${difficulty} (${complexity}).
        Return the word, an emoji for it, and a short context sentence like "I see a..."
    `;

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    word: { type: Type.STRING },
                    emoji: { type: Type.STRING },
                    context: { type: Type.STRING }
                },
                required: ["word", "emoji", "context"]
            }
        }
    });
    return JSON.parse(response.text || "{}");
};

export const checkRhyme = async (targetWord: string, userWord: string) => {
    const ai = getAiClient();
    const prompt = `
        Target Word: "${targetWord}"
        User Word: "${userWord}"
        
        Task: Determine if the User Word rhymes with the Target Word.
        Audience: A 5-7 year old child.
        
        Rules:
        1. If it rhymes perfectly, say yes.
        2. If it's a "slant rhyme" acceptable for a kindergartner, say yes.
        3. If it doesn't rhyme, say no gently.
        4. Provide a short, encouraging feedback sentence (max 10 words).
    `;

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    isRhyme: { type: Type.BOOLEAN },
                    feedback: { type: Type.STRING },
                    score: { type: Type.INTEGER, description: "Confidence 0-100" }
                },
                required: ["isRhyme", "feedback", "score"]
            }
        }
    });
    return JSON.parse(response.text || "{}");
};

/* --- Phonics Pot --- */

export const generatePhonicsMatch = async (difficulty: 'easy' | 'medium' | 'hard') => {
  const ai = getAiClient();
  
  let promptDesc = "3-letter CVC words (e.g. CAT, DOG, PIG). Simple short vowels.";
  if (difficulty === 'medium') promptDesc = "4-letter words with blends (e.g. FROG, DRUM, MILK).";
  if (difficulty === 'hard') promptDesc = "Simple sight words or 5-letter words (e.g. APPLE, HOUSE).";

  const prompt = `
    Generate a phonics word for a Kindergarten/1st Grade child. Difficulty: ${difficulty} (${promptDesc}).
    Return the word (uppercase) and a matching emoji.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          emoji: { type: Type.STRING }
        },
        required: ["word", "emoji"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

/* --- Constellation Tracer --- */

export const generateConstellation = async (difficulty: 'easy' | 'medium' | 'hard') => {
    const ai = getAiClient();
    
    // Adjusted point counts for young children (fine motor skills)
    let ptCount = 4;
    if (difficulty === 'medium') ptCount = 6;
    if (difficulty === 'hard') ptCount = 8;

    const prompt = `
        Generate a connect-the-dots constellation game data.
        Difficulty: ${difficulty} (approx ${ptCount} points).
        Shape: A simple recognizable object for a 5-year-old (e.g., Star, Square, Triangle, Heart, Fish).
        Coordinate System: x and y are 0-100 (percentages). Keep points within 15-85 range.
        Points must be ordered sequentially to form the shape.
        
        Return JSON with:
        - label: Name of the shape
        - points: Array of {x, y} objects
        - icon: An emoji representing the shape (revealed at end)
        - color: A vibrant hex color string for the lines
    `;

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    label: { type: Type.STRING },
                    points: { 
                        type: Type.ARRAY, 
                        items: { 
                            type: Type.OBJECT, 
                            properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } },
                            required: ["x", "y"]
                        } 
                    },
                    icon: { type: Type.STRING },
                    color: { type: Type.STRING }
                },
                required: ["label", "points", "icon", "color"]
            }
        }
    });
    return JSON.parse(response.text || "{}");
};

/* --- Parent Dashboard Analysis --- */

export const generateParentInsight = async (childName: string, stats: any) => {
  const ai = getAiClient();
  const prompt = `
    Analyze the learning progress for a child named ${childName}.
    Stats: ${JSON.stringify(stats)}
    
    Task: Write a short, encouraging summary for the parent (max 3 sentences). 
    Highlight areas where the child is doing well (high levels/stars).
    Suggest one simple, fun real-world activity related to their current learning (e.g. "Count red cars today" if doing math).
    Tone: Warm, professional, helpful.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          activityTip: { type: Type.STRING }
        },
        required: ["summary", "activityTip"]
      }
    }
  });
  return JSON.parse(response.text || "{}");
};

/* --- Bead Builder Patterns --- */

export const generateBeadPattern = async (level: number) => {
    const ai = getAiClient();
    
    // K-1 Patterning Standards (Algebraic Thinking)
    // AB, ABB, ABC, AABB
    const prompt = `
        Generate a bead pattern for a Kindergarten/1st Grade child. Level ${level}.
        Available Colors: red, blue, gold, green.
        
        Difficulty Guide:
        - Level 7: ABAB Pattern (e.g. Red, Blue, Red, Blue)
        - Level 8: AABB Pattern (e.g. Red, Red, Blue, Blue)
        - Level 9: ABC Pattern (e.g. Red, Blue, Green)
        - Level 10+: ABB or AAB Patterns.
        
        Return a JSON object with 'pattern' (array of color strings) and 'explanation' (string, e.g. "A red and blue pattern").
    `;
    
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    pattern: { 
                        type: Type.ARRAY, 
                        items: { type: Type.STRING, enum: ["red", "blue", "gold", "green"] } 
                    },
                    explanation: { type: Type.STRING }
                },
                required: ["pattern", "explanation"]
            }
        }
    });
    return JSON.parse(response.text || "{}");
};
