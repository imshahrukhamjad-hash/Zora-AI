import { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Send, Bot, User, Volume2, Sparkles, Camera, History, Settings, MoreVertical, X } from 'lucide-react';
import zoraFace from './assets/zora-face.png';

function App() {
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, text: "Welcome back. I am Zora, your advanced AI presence. How shall we proceed today?", sender: 'bot' }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  
  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const toggleCamera = async () => {
    if (showCamera) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      setShowCamera(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setShowCamera(true);
      } catch (err) {
        console.error("Error accessing camera:", err);
      }
    }
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        let currentTranscript = '';
        let isFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
          if (event.results[i].isFinal) isFinal = true;
        }
        setInputText(currentTranscript);
        
        if (isFinal) {
          setTimeout(() => {
            const btn = document.getElementById('send-button');
            if (btn && !btn.disabled) btn.click();
          }, 400);
        }
      };

      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListen = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setInputText('');
      recognitionRef.current.start();
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!inputText.trim()) return;

    const userMessage = { id: Date.now(), text: inputText, sender: 'user' };
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: userMessage.text })
      });

      const data = await response.json();
      const fullReply = data.reply || "Connection interrupted. Please try again.";
      
      // Handle Tool Calls
      if (data.toolCalls && data.toolCalls.length > 0) {
        for (const call of data.toolCalls) {
          if (call.name === 'open_url') {
            window.open(call.args.url, '_blank');
          } else if (call.name === 'toggle_camera') {
            if (showCamera !== (call.args.state === 'on')) await toggleCamera();
          }
        }
      }

      const botMessageId = Date.now() + 1;
      setMessages(prev => [...prev, { id: botMessageId, text: "", sender: 'bot' }]);

      // Start speaking
      let isSpeechSupported = false;
      if ('speechSynthesis' in window) {
        isSpeechSupported = true;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(fullReply);
        utterance.rate = 1.05;
        utterance.pitch = 1.1;
        
        const voices = window.speechSynthesis.getVoices();
        let femaleVoice = voices.find(v => 
          v.name.includes('Zira') || 
          v.name.includes('Google UK English Female') || 
          v.name.includes('Google US English') || // Default Google female voice
          v.name.includes('Samantha') || // Mac female
          v.name.includes('Victoria') ||
          v.name.toLowerCase().includes('female')
        );
        
        // If specific female not found, try any voice that isn't known to be male (like David/Mark)
        if (!femaleVoice) {
          femaleVoice = voices.find(v => !v.name.includes('David') && !v.name.includes('Mark') && !v.name.includes('Daniel'));
        }
        
        if (femaleVoice) utterance.voice = femaleVoice;

        utterance.onstart = () => setIsTalking(true);
        utterance.onend = () => setIsTalking(false);
        utterance.onerror = () => setIsTalking(false);
        
        window.speechSynthesis.speak(utterance);
      } else {
        setIsTalking(true);
      }

      // Typing effect
      let currentText = "";
      const words = fullReply.split(' ');
      for (let i = 0; i < words.length; i++) {
        currentText += (i === 0 ? "" : " ") + words[i];
        setMessages(prev => prev.map(m => m.id === botMessageId ? { ...m, text: currentText } : m));
        await new Promise(r => setTimeout(r, 40 + Math.random() * 30));
      }
      
      if (!isSpeechSupported) {
        setIsTalking(false);
      }
    } catch (error) {
      setMessages(prev => [...prev, { id: Date.now() + 1, text: "Server offline. Ensure the backend is running.", sender: 'bot' }]);
    } finally {
      setIsLoading(false);
      setIsTalking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex overflow-hidden font-sans selection:bg-indigo-500/30">
      
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 glass-effect transition-transform duration-500 ease-in-out border-r border-white/5 ${showSidebar ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0`}>
        <div className="h-full flex flex-col p-6">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Zora <span className="text-indigo-400">AI</span></h1>
          </div>
          
          <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-2 hidden">
            <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-4">Recent Tasks</div>
            {[1, 2, 3].map(i => (
              <button key={i} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 transition-all group text-left">
                <History className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" />
                <span className="text-sm text-slate-400 group-hover:text-slate-200 truncate">Interaction Archive {i}</span>
              </button>
            ))}
          </div>

          <div className="mt-auto pt-6 border-t border-white/5 space-y-2">
            <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 transition-all text-slate-400 hover:text-slate-200">
              <Settings className="w-4 h-4" />
              <span className="text-sm font-medium">Neural Config</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col min-w-0 min-h-0">
        
        {/* Animated Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-indigo-600/10 blur-[120px] animate-pulse" />
          <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-violet-600/10 blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
        </div>

        {/* Top Header */}
        <header className="h-20 flex items-center justify-between px-8 z-10">
          <div className="flex items-center gap-4">
            <button onClick={() => setShowSidebar(!showSidebar)} className="lg:hidden p-2 hover:bg-white/5 rounded-lg">
              <History className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
              <span className="text-xs font-semibold tracking-widest text-slate-400 uppercase">System Active</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={toggleCamera} className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${showCamera ? 'bg-indigo-600 shadow-lg shadow-indigo-600/40 text-white' : 'glass-effect text-slate-400 hover:text-white'}`}>
              <Camera className="w-5 h-5" />
            </button>
            <button className="w-10 h-10 rounded-full glass-effect flex items-center justify-center text-slate-400 hover:text-white transition-all">
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Interaction Stage */}
        <div className="flex-1 flex flex-col lg:flex-row p-6 lg:p-10 gap-10 overflow-hidden relative min-h-0">
          
          {/* Chat Pane */}
          <div className="flex-1 flex flex-col glass-effect rounded-[2.5rem] overflow-hidden z-10 border border-white/5 shadow-2xl min-h-0">
            <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex items-start gap-4 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${msg.sender === 'bot' ? 'bg-indigo-500/10 border border-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-400'}`}>
                    {msg.sender === 'bot' ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
                  </div>
                  <div className={`max-w-[85%] px-6 py-4 rounded-3xl ${msg.sender === 'user' ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-tr-none shadow-xl' : 'bg-white/5 border border-white/5 text-slate-200 rounded-tl-none'}`}>
                    <p className="text-[15px] leading-relaxed font-light">{msg.text}</p>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex items-start gap-4">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="bg-white/5 border border-white/5 rounded-3xl rounded-tl-none px-6 py-5 flex items-center gap-1.5">
                    {[1, 2, 3].map(i => <div key={i} className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: `${(i-1)*0.2}s` }} />)}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input Footer */}
            <div className="p-6 bg-white/[0.02] border-t border-white/5">
              <form onSubmit={handleSend} className="flex items-center gap-4 bg-slate-900/50 border border-white/10 rounded-[2rem] p-2 focus-within:border-indigo-500/40 transition-all">
                <button type="button" onClick={toggleListen} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isListening ? 'bg-red-500/20 text-red-500 animate-pulse' : 'hover:bg-white/5 text-slate-400'}`}>
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Initiate command..."
                  className="flex-1 bg-transparent border-none focus:outline-none text-slate-200 placeholder-slate-600 px-2 text-[15px]"
                />
                <button id="send-button" type="submit" disabled={!inputText.trim() || isLoading} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${inputText.trim() && !isLoading ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'text-slate-600'}`}>
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </div>
          </div>

          {/* Persona Pane (The Talking Head) */}
          <div className="w-full lg:w-96 flex flex-col items-center justify-center gap-8 z-10">
            <div className="relative w-72 h-72 lg:w-80 lg:h-80">
              {/* Outer Rings */}
              <div className={`absolute inset-[-20%] rounded-full border border-indigo-500/20 transition-all duration-1000 ${isTalking ? 'scale-110 opacity-50' : 'scale-100 opacity-20'}`} />
              <div className={`absolute inset-[-10%] rounded-full border border-indigo-500/10 transition-all duration-700 ${isTalking ? 'scale-105 opacity-40' : 'scale-100 opacity-10'}`} />
              
              {/* The Head */}
              <div className={`relative w-full h-full rounded-full overflow-hidden transition-all duration-500 ${isTalking ? 'scale-105 glow-primary' : 'scale-100'}`}>
                <img 
                  src={zoraFace} 
                  alt="Zora Presence" 
                  className={`w-full h-full object-contain filter contrast-125 brightness-110 ${isTalking ? 'animate-talking' : 'animate-float'}`} 
                />
                
                {/* Lip Sync Overlay (SVG Filtered) */}
                <div className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-300 ${isTalking ? 'opacity-100' : 'opacity-0'}`}>
                   <img 
                    src={zoraFace} 
                    alt="Sync" 
                    className="w-full h-full object-contain mix-blend-screen"
                    style={{ 
                      clipPath: 'ellipse(10% 6% at 50% 68%)',
                      filter: 'url(#vocalWarp) brightness(1.5) contrast(1.2)'
                    }}
                  />
                </div>

                {/* Camera Overlay */}
                {showCamera && (
                  <div className="absolute inset-0 z-20">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover grayscale brightness-125 mix-blend-overlay" />
                    <div className="absolute inset-0 bg-indigo-500/20" />
                  </div>
                )}
              </div>

              {/* Status Visualizer */}
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 flex items-end gap-1 h-12">
                {[...Array(12)].map((_, i) => (
                  <div 
                    key={i} 
                    className="w-1 bg-indigo-500/40 rounded-full" 
                    style={{ 
                      height: isTalking || isListening ? `${20 + Math.random() * 80}%` : '10%',
                      transition: 'height 0.15s ease'
                    }} 
                  />
                ))}
              </div>
            </div>
            
            <div className="text-center space-y-2">
              <h2 className="text-lg font-semibold text-slate-200 tracking-wide uppercase">Zora</h2>
              <p className="text-xs text-indigo-400 font-bold tracking-[0.2em]">{isTalking ? 'VOCALIZING' : isListening ? 'LISTENING' : 'IDLE'}</p>
            </div>
          </div>

        </div>

      </main>

      {/* SVG Filters */}
      <svg style={{ position: 'absolute', width: 0, height: 0 }}>
        <defs>
          <filter id="vocalWarp">
            <feTurbulence type="turbulence" baseFrequency="0.05" numOctaves="2" result="noise">
              <animate attributeName="baseFrequency" values="0.05;0.15;0.05" dur="0.12s" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={isTalking ? "25" : "0"} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        .animate-float { animation: float 6s ease-in-out infinite; }
        
        @keyframes talking {
          0%, 100% { transform: scale(1); filter: brightness(1); }
          50% { transform: scale(1.02); filter: brightness(1.2); }
        }
        .animate-talking { animation: talking 0.15s ease-in-out infinite; }

      `}} />
    </div>
  );
}

export default App;
