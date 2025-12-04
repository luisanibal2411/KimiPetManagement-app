import React, { useState } from 'react';
import { askGemini, searchGrounding, generatePetImage } from '../services/geminiService';
import { Pet } from '../types';

interface AIChatProps {
  inventory: Pet[];
}

interface Message {
  role: 'user' | 'ai';
  content: string;
  type?: 'text' | 'image';
  sources?: any[];
}

const AIChat: React.FC<AIChatProps> = ({ inventory }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', content: 'Hola, soy la inteligencia de KimiPet. Pregúntame sobre el inventario, costos, o pídeme que genere una imagen.' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<'chat' | 'search' | 'image' | 'think'>('chat');
  const [aspectRatio, setAspectRatio] = useState('1:1');

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      if (mode === 'image') {
        const imageUrl = await generatePetImage(userMsg.content, aspectRatio);
        if (imageUrl) {
          setMessages(prev => [...prev, { role: 'ai', content: imageUrl, type: 'image' }]);
        } else {
          setMessages(prev => [...prev, { role: 'ai', content: 'Lo siento, no pude generar la imagen.' }]);
        }
      } else if (mode === 'search') {
        const { text, sources } = await searchGrounding(userMsg.content);
        setMessages(prev => [...prev, { role: 'ai', content: text || 'Sin resultados.', sources }]);
      } else if (mode === 'think') {
        // Prepare context
        const context = JSON.stringify(inventory.map(p => ({
          raza: p.breed, species: p.species, utility: p.utility, status: p.status
        })));
        const response = await askGemini(userMsg.content, context, true);
        setMessages(prev => [...prev, { role: 'ai', content: response || 'No response.' }]);
      } else {
        // Standard Chat
        const context = JSON.stringify(inventory.slice(0, 50)); // Limit context size
        const response = await askGemini(userMsg.content, context, false);
        setMessages(prev => [...prev, { role: 'ai', content: response || 'No response.' }]);
      }
    } catch (e) {
      setMessages(prev => [...prev, { role: 'ai', content: 'Ocurrió un error al procesar tu solicitud.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-lg shadow-lg overflow-hidden">
      {/* Header & Mode Selection */}
      <div className="bg-indigo-700 p-4 text-white flex flex-col md:flex-row justify-between items-center gap-4">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <i className="fas fa-robot"></i> KimiPet AI
        </h2>
        <div className="flex bg-indigo-800 rounded-lg p-1">
          <button 
            onClick={() => setMode('chat')}
            className={`px-3 py-1 rounded ${mode === 'chat' ? 'bg-white text-indigo-900' : 'text-indigo-200'}`}
          >Chat</button>
           <button 
            onClick={() => setMode('think')}
            className={`px-3 py-1 rounded ${mode === 'think' ? 'bg-white text-indigo-900' : 'text-indigo-200'}`}
          >Analizar (Thinking)</button>
          <button 
            onClick={() => setMode('search')}
            className={`px-3 py-1 rounded ${mode === 'search' ? 'bg-white text-indigo-900' : 'text-indigo-200'}`}
          >Buscar (Web)</button>
          <button 
            onClick={() => setMode('image')}
            className={`px-3 py-1 rounded ${mode === 'image' ? 'bg-white text-indigo-900' : 'text-indigo-200'}`}
          >Imagen</button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-lg p-3 ${
              msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white shadow border border-gray-200 text-gray-800'
            }`}>
              {msg.type === 'image' ? (
                <div>
                   <img src={msg.content} alt="Generated" className="rounded-lg max-h-64 object-cover" />
                   <a href={msg.content} download="kimipet-ai.png" className="block text-center text-sm mt-2 text-indigo-600">Descargar</a>
                </div>
              ) : (
                <div className="whitespace-pre-wrap">{msg.content}</div>
              )}
              
              {/* Grounding Sources */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-3 pt-2 border-t text-xs">
                  <p className="font-bold text-gray-500 mb-1">Fuentes:</p>
                  {msg.sources.map((chunk, i) => {
                     // The groundingChunk structure from API
                     const url = chunk.web?.uri || chunk.web?.url;
                     const title = chunk.web?.title || 'Fuente web';
                     if (!url) return null;
                     return (
                       <a key={i} href={url} target="_blank" rel="noreferrer" className="block text-blue-500 hover:underline truncate">
                         {title}
                       </a>
                     );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="bg-white shadow p-3 rounded-lg flex items-center gap-2 text-gray-500">
               <i className="fas fa-circle-notch fa-spin"></i> Procesando...
             </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t">
        {mode === 'image' && (
           <div className="mb-2 flex gap-2 text-sm text-gray-600 items-center">
             <span>Aspect Ratio:</span>
             <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="border rounded p-1">
               <option value="1:1">1:1 (Cuadrado)</option>
               <option value="3:4">3:4</option>
               <option value="4:3">4:3</option>
               <option value="16:9">16:9 (Paisaje)</option>
               <option value="9:16">9:16 (Historia)</option>
             </select>
           </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={
              mode === 'image' ? "Describe la imagen (ej: Golden Retriever corriendo)" :
              mode === 'search' ? "¿Cuánto cuesta un Persa en Lima?" :
              mode === 'think' ? "Analiza la rentabilidad por raza..." :
              "Escribe tu mensaje..."
            }
            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading}
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            <i className="fas fa-paper-plane"></i>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIChat;