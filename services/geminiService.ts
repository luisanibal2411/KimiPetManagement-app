
import { GoogleGenAI, Type, Schema, Modality } from "@google/genai";

// --- Text & Reasoning ---

export const askGemini = async (prompt: string, context?: string, useReasoning: boolean = false) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const modelName = useReasoning ? 'gemini-3-pro-preview' : 'gemini-2.5-flash';
    const config: any = {
      systemInstruction: `You are an expert AI assistant for KimiPet, a pet store management system. 
      You have access to inventory data provided in the context. 
      Analyze trends, profits, and answer questions accurately.
      Context Data: ${context || 'No data provided.'}`,
    };

    if (useReasoning) {
      config.thinkingConfig = { thinkingBudget: 32768 };
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: config
    });

    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Error generating response.";
  }
};

export const searchGrounding = async (query: string) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: query,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
    
    const text = response.text;
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    return { text, sources };
  } catch (error) {
    console.error("Search Grounding Error:", error);
    throw error;
  }
};

// --- Image Generation ---

export const generatePetImage = async (prompt: string, aspectRatio: string = "1:1") => {
  // Use gemini-3-pro-image-preview for high quality
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [{ text: prompt }]
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio as any, 
          imageSize: "1K"
        }
      }
    });

    let imageUrl = '';
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
    return imageUrl;
  } catch (error) {
    console.error("Image Gen Error:", error);
    return null;
  }
};

// --- TTS ---

export const speakText = async (text: string) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const audioBuffer = await decodeAudioData(decode(base64Audio), audioContext);
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.start();
    }
  } catch (error) {
    console.error("TTS Error:", error);
  }
};

// --- Live API Helpers ---

// Base64 decoding for Audio
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext
): Promise<AudioBuffer> {
  // Simple wrapper for decodeAudioData, but manual PCM decoding is usually safer for raw streams.
  // However, the TTS returns an encoded container usually, unless raw PCM requested.
  // The Live API returns raw PCM.
  // For TTS specifically, the SDK returns raw audio bytes in a container usually handled by context.decodeAudioData
  // BUT for Live API, we need the manual PCM decode.
  
  // Re-implementing the manual PCM decode from the prompt for Live API usage specifically.
  const dataInt16 = new Int16Array(data.buffer);
  const numChannels = 1;
  const sampleRate = 24000;
  
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const liveApiConnect = (
  onAudioData: (buffer: AudioBuffer) => void,
  contextData: string
) => {
  const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 16000});
  const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 24000});
  
  let nextStartTime = 0;
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  let sessionPromise: Promise<any>;

  const config = {
    model: 'gemini-2.5-flash-native-audio-preview-09-2025',
    callbacks: {
      onopen: async () => {
        console.log("Live API Connected");
        // Start Microphone
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const source = inputAudioContext.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                const l = inputData.length;
                const int16 = new Int16Array(l);
                for (let i = 0; i < l; i++) {
                    int16[i] = inputData[i] * 32768;
                }
                
                const b64 = btoa(
                    String.fromCharCode(...new Uint8Array(int16.buffer))
                );
                
                if (sessionPromise) {
                    sessionPromise.then((session) => {
                        session.sendRealtimeInput({
                            media: {
                                mimeType: 'audio/pcm;rate=16000',
                                data: b64
                            }
                        });
                    });
                }
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContext.destination);
        } catch(e) {
            console.error(e);
        }
      },
      onmessage: async (msg: any) => {
         const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
         if (base64Audio) {
             nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
             const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContext);
             onAudioData(audioBuffer); // Pass back to component to play
         }
      },
      onclose: () => console.log("Live API Closed"),
      onerror: (err: any) => console.error("Live API Error", err)
    },
    config: {
       responseModalities: [Modality.AUDIO],
       systemInstruction: `You are the KimiPet Voice Assistant. Help the user manage the pet inventory. 
       Current Data Context: ${contextData.substring(0, 5000)}... (truncated)`,
    }
  };

  sessionPromise = ai.live.connect(config);
  return sessionPromise;
}
