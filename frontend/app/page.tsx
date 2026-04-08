/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";

// Animated particle background
function ParticleField() {
  const [particles, setParticles] = useState<React.CSSProperties[]>([]);

  useEffect(() => {
    requestAnimationFrame(() => {
      setParticles(
        Array.from({ length: 15 }).map(() => ({
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 8}s`,
          animationDuration: `${6 + Math.random() * 6}s`,
          width: `${2 + Math.random() * 2}px`,
          height: `${2 + Math.random() * 2}px`,
          opacity: 0.15 + Math.random() * 0.3,
        }))
      );
    });
  }, []);

  return (
    <div className="particle-field" aria-hidden="true">
      {particles.map((style, i) => (
        <div key={i} className="particle" style={style} />
      ))}
    </div>
  );
}

// Score ring component
function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 48;
  const circ = 2 * Math.PI * r;
  const [animatedScore, setAnimatedScore] = useState(0);
  const [offset, setOffset] = useState(circ);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedScore(score);
      setOffset(circ - (score / 100) * circ);
    }, 300);
    return () => clearTimeout(timer);
  }, [score, circ]);

  return (
    <div className="score-ring-container">
      <svg width="116" height="116" viewBox="0 0 116 116">
        <circle cx="58" cy="58" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="9" />
        <circle
          cx="58" cy="58" r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 58 58)"
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(0.34,1.56,0.64,1)", filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div className="score-ring-label">
        <span className="score-number">{animatedScore}</span>
        <span className="score-pct">%</span>
      </div>
    </div>
  );
}

// Voice-to-text hook — fixed: no more repeated sentences
function useVoiceToText() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [supported, setSupported] = useState(false);
  const recognitionRef = useRef<any>(null);
  const finalizedRef = useRef("");

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: any) => {
        let finalText = "";
        let interimText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalText += t;
          } else {
            interimText += t;
          }
        }
        if (finalText) {
          finalizedRef.current += (finalizedRef.current ? " " : "") + finalText.trim();
        }
        const combined = finalizedRef.current + (interimText ? " " + interimText.trim() : "");
        setTranscript(combined.trim());
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
    }
  }, []);

  const startListening = useCallback(() => {
    if (recognitionRef.current && !isListening) {
      finalizedRef.current = "";
      setTranscript("");
      recognitionRef.current.start();
      setIsListening(true);
    }
  }, [isListening]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, [isListening]);

  return { isListening, transcript, supported, startListening, stopListening };
}

const MOODS = [
  { emoji: "😊", label: "Great", value: "great" },
  { emoji: "🙂", label: "Good", value: "good" },
  { emoji: "😐", label: "Okay", value: "okay" },
  { emoji: "😔", label: "Low", value: "low" },
  { emoji: "😤", label: "Stressed", value: "stressed" },
];

const QUICK_HABITS = [
  { label: "Study", value: "Studied for 2 hours", icon: "📚" },
  { label: "Gym", value: "Did a 30 min workout", icon: "🏋️" },
  { label: "Sleep", value: "Slept for 8 hours", icon: "😴" },
  { label: "Water", value: "Drank 8 glasses of water", icon: "💧" },
  { label: "Meditate", value: "Meditated for 20 mins", icon: "🧘" },
];

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [quote, setQuote] = useState<{ text: string; author: string } | null>(null);
  const [selectedMood, setSelectedMood] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { isListening, transcript, supported, startListening, stopListening } = useVoiceToText();

  const fetchProfile = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await axios.get("http://127.0.0.1:8001/profile", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUserData(res.data);
    } catch {}
  };

  // Chatbot state
  const [chatOpen, setChatOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{role: string; text: string}[]>([
    { role: "bot", text: "Hey! 👋 I'm your HabitAI assistant. Ask me about study tips, exercise, sleep, hydration, or stress management!" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Focus Mode State
  const [focusMode, setFocusMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [focusActive, setFocusActive] = useState(false);

  useEffect(() => {
    let t: any;
    if (focusActive && timeLeft > 0) {
      t = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0) {
      setFocusActive(false);
      logQuickHabit("Completed 25m Focus Session");
      setFocusMode(false);
      setTimeLeft(25 * 60);
    }
    return () => clearInterval(t);
  }, [focusActive, timeLeft]);

  const formatTime = (secs: number) => `${Math.floor(secs / 60).toString().padStart(2, '0')}:${(secs % 60).toString().padStart(2, '0')}`;

  const finishFocus = () => {
    setFocusActive(false);
    setFocusMode(false);
    if (timeLeft < 25 * 60) logQuickHabit("Completed Focus Session");
    setTimeLeft(25 * 60);
  };

  useEffect(() => {
    setMounted(true);
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }
    axios.get("http://127.0.0.1:8001/quote").then(res => setQuote(res.data)).catch(() => {});
    fetchProfile();
  }, []);

  const prevTextBeforeVoice = useRef("");

  useEffect(() => {
    if (isListening && transcript) {
      const base = prevTextBeforeVoice.current;
      setText(base ? base + " " + transcript : transcript);
    }
  }, [transcript, isListening]);

  // Capture text state when voice starts
  useEffect(() => {
    if (isListening) {
      prevTextBeforeVoice.current = text;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening]);

  const addQuickHabit = (habit: string) => {
    setText(prev => prev.trim() ? prev + ", " + habit.toLowerCase() : habit);
    textareaRef.current?.focus();
  };

  const logQuickHabit = async (habitVal: string) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    setLoading(true);
    try {
      const res = await axios.post("http://127.0.0.1:8001/analyze", { text: habitVal, mood: selectedMood }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResult(res.data);
      setText("");
      fetchProfile();
    } catch (err: any) {
      setError("Quick log failed. Try typing!");
    } finally {
      setLoading(false);
    }
  };

  // Chatbot auto-scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setChatInput("");
    setChatLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post("http://127.0.0.1:8001/chat", { message: userMsg }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setChatMessages(prev => [...prev, { role: "bot", text: res.data.reply }]);
    } catch {
      setChatMessages(prev => [...prev, { role: "bot", text: "Sorry, I couldn't connect. Try again! 🔄" }]);
    }
    setChatLoading(false);
  };

  const handleSubmit = async () => {
    if (!text.trim()) { setError("Write something first ⚠️"); return; }
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }

    setError(""); setLoading(true); setResult(null);

    try {
      const res = await axios.post("http://127.0.0.1:8001/analyze", { text, mood: selectedMood }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setResult(res.data);
      setText("");
      setSelectedMood("");
    } catch (err: any) {
      if (err.response?.status === 401) {
        setError("Session expired. Redirecting... 🔐");
        localStorage.removeItem("token");
        setTimeout(() => { window.location.href = "/login"; }, 1200);
      } else {
        setError("Something went wrong. Try again ❌");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const score = result?.data?.score || 0;
  const getScoreColor = () => {
    if (score >= 70) return "#4ade80";
    if (score >= 40) return "#facc15";
    return "#f87171";
  };

  const metrics = result ? [
    { icon: "📚", label: "Study", value: result.data.analysis.study ? "Yes" : "No", active: result.data.analysis.study },
    { icon: "🏋️", label: "Exercise", value: result.data.analysis.exercise ? "Yes" : "No", active: result.data.analysis.exercise },
    { icon: "😴", label: "Sleep", value: result.data.analysis.sleep ? "Yes" : "No", active: result.data.analysis.sleep },
    { icon: "💧", label: "Water", value: result.data.analysis.water ? "Yes" : "No", active: result.data.analysis.water },
    { icon: "🧘", label: "Meditate", value: result.data.analysis.meditation ? "Yes" : "No", active: result.data.analysis.meditation },
    { icon: "⏱", label: "Hours", value: result.data.analysis.study_hours, active: result.data.analysis.study_hours > 0 },
  ] : [];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@300;400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg: #050810;
          --surface: rgba(255,255,255,0.04);
          --surface-hover: rgba(255,255,255,0.07);
          --border: rgba(255,255,255,0.08);
          --text: #e2e8f0;
          --muted: rgba(226,232,240,0.45);
          --accent: #6366f1;
          --accent-glow: rgba(99,102,241,0.3);
          --green: #4ade80;
          --yellow: #facc15;
          --red: #f87171;
          --nav-height: 58px;
        }

        html { scroll-behavior: smooth; }
        body { background: var(--bg); color: var(--text); font-family: 'Syne', sans-serif; -webkit-font-smoothing: antialiased; }

        /* ── NAV ── */
        .top-nav {
          position: fixed; top: 0; left: 0; right: 0; z-index: 100;
          height: var(--nav-height);
          display: flex; align-items: center; justify-content: space-between;
          padding: 0 20px;
          background: rgba(5,8,16,0.85);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border-bottom: 1px solid var(--border);
        }
        .top-nav-left { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
        .nav-logo-icon {
          width: 32px; height: 32px;
          background: linear-gradient(135deg, #6366f1, #818cf8);
          border-radius: 9px; display: flex; align-items: center; justify-content: center;
          font-size: 14px; box-shadow: 0 4px 12px rgba(99,102,241,0.35); flex-shrink: 0;
        }
        .nav-logo-txt { font-size: 15px; font-weight: 800; letter-spacing: -0.02em; white-space: nowrap; }
        .top-nav-right { display: flex; align-items: center; gap: 8px; }
        .nav-btn {
          padding: 7px 14px; border-radius: 10px; font-family: 'Syne', sans-serif;
          font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s;
          border: 1px solid var(--border); background: transparent; color: var(--text);
          white-space: nowrap; line-height: 1;
        }
        .nav-btn:hover { background: var(--surface-hover); border-color: rgba(255,255,255,0.15); transform: translateY(-1px); }
        .nav-btn-primary { background: rgba(99,102,241,0.15); border-color: rgba(99,102,241,0.3); color: #a5b4fc; }
        .nav-btn-primary:hover { background: rgba(99,102,241,0.25); }
        .nav-btn-logout { background: rgba(248,113,113,0.08); border-color: rgba(248,113,113,0.2); color: #fca5a5; }
        .nav-btn-logout:hover { background: rgba(248,113,113,0.15); }

        /* ── AURORA & PARTICLES ── */
        .aurora { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
        .aurora::before {
          content: ''; position: absolute; top: -30%; left: -20%; width: 65%; height: 65%;
          background: radial-gradient(ellipse, rgba(99,102,241,0.11) 0%, transparent 70%);
          animation: float1 12s ease-in-out infinite alternate;
        }
        .aurora::after {
          content: ''; position: absolute; bottom: -20%; right: -10%; width: 55%; height: 55%;
          background: radial-gradient(ellipse, rgba(139,92,246,0.09) 0%, transparent 70%);
          animation: float2 15s ease-in-out infinite alternate;
        }
        @keyframes float1 { from { transform: translate(0,0) scale(1); } to { transform: translate(5%,8%) scale(1.1); } }
        @keyframes float2 { from { transform: translate(0,0) scale(1); } to { transform: translate(-5%,-5%) scale(1.15); } }

        .particle-field { position: fixed; inset: 0; pointer-events: none; z-index: 0; }
        .particle {
          position: absolute; bottom: -10px; border-radius: 50%; background: var(--accent);
          animation: rise linear infinite;
        }
        @keyframes rise {
          0% { transform: translateY(0) scale(1); opacity: 0; }
          10% { opacity: 1; } 90% { opacity: 0.6; }
          100% { transform: translateY(-100vh) scale(0.3); opacity: 0; }
        }

        /* ── PAGE WRAPPER ── */
        .page {
          min-height: 100vh;
          padding-top: calc(var(--nav-height) + 24px);
          padding-bottom: 60px;
          padding-left: 16px;
          padding-right: 16px;
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
          overflow-x: hidden;
        }

        .wrap {
          width: 100%;
          max-width: 640px;
          position: relative;
          z-index: 1;
          opacity: ${mounted ? 1 : 0};
          transform: translateY(${mounted ? 0 : 20}px);
          transition: opacity 0.6s cubic-bezier(0.34,1.56,0.64,1), transform 0.6s cubic-bezier(0.34,1.56,0.64,1);
        }

        /* ── QUOTE BANNER ── */
        .quote-banner {
          text-align: center; margin-bottom: 24px; padding: 14px 18px;
          background: linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.1)); /* Brightened */
          border: 1px solid rgba(99,102,241,0.3); border-radius: 14px;
          animation: fadeSlideUp 0.5s ease 0.1s both;
        }
        .quote-text {
          font-size: 13px; font-style: italic; color: rgba(255,255,255,0.95); /* Better contrast */
          line-height: 1.55; margin-bottom: 5px;
          display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
        }
        .quote-author { font-size: 11px; color: #cbd5e1; font-family: 'JetBrains Mono', monospace; }

        /* ── HEADER ── */
        .header { text-align: center; margin-bottom: 28px; }
        .badge {
          display: inline-flex; align-items: center; gap: 6px; padding: 5px 14px;
          border-radius: 100px; background: var(--surface); border: 1px solid var(--border);
          font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--muted);
          letter-spacing: 0.08em; margin-bottom: 16px; text-transform: uppercase;
        }
        .badge-dot {
          width: 6px; height: 6px; border-radius: 50%; background: var(--green);
          box-shadow: 0 0 8px var(--green); animation: pulse 2s ease infinite; flex-shrink: 0;
        }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
        .headline {
          font-size: clamp(28px, 7vw, 46px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.1;
          background: linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.5) 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
          margin-bottom: 10px;
        }
        .sub { font-size: 14px; color: var(--muted); font-weight: 400; line-height: 1.5; }

        /* ── CARD ── */
        .card {
          background: var(--surface); border: 1px solid var(--border);
          border-radius: 20px; padding: 22px; backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          position: relative; overflow: hidden; animation: fadeSlideUp 0.5s ease both;
        }
        .card::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent);
          pointer-events: none;
        }
        @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ── SECTION LABEL ── */
        .section-label {
          display: block; font-size: 10px; font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); margin-bottom: 10px;
        }

        /* ── MOOD SELECTOR ── */
        .mood-section { margin-bottom: 18px; }
        .mood-row { display: flex; gap: 6px; flex-wrap: wrap; }
        .mood-btn {
          display: flex; flex-direction: column; align-items: center; gap: 3px;
          padding: 9px 10px; border-radius: 12px; background: rgba(0,0,0,0.25);
          border: 1px solid var(--border); cursor: pointer; transition: all 0.2s;
          font-family: 'Syne', sans-serif; color: var(--muted);
          flex: 1; min-width: 52px; max-width: 80px;
        }
        .mood-btn:hover { border-color: rgba(255,255,255,0.15); transform: translateY(-2px); background: rgba(0,0,0,0.35); }
        .mood-btn.selected { 
          border-color: #818cf8; background: rgba(99,102,241,0.25); color: white; 
          box-shadow: 0 0 0 2px rgba(99,102,241,0.4), 0 0 20px rgba(99,102,241,0.2); 
          transform: translateY(-2px);
        }
        .mood-emoji { font-size: 20px; line-height: 1; }
        .mood-txt { font-size: 10px; font-weight: 600; letter-spacing: 0.03em; white-space: nowrap; }

        /* ── QUICK HABITS ── */
        .quick-section { margin-bottom: 18px; }
        .quick-row { display: flex; flex-wrap: wrap; gap: 6px; }
        .quick-btn {
          padding: 6px 12px; border-radius: 100px; background: rgba(0,0,0,0.2);
          border: 1px solid var(--border); color: var(--muted); font-size: 12px;
          font-family: 'Syne', sans-serif; font-weight: 500; cursor: pointer; transition: all 0.2s;
          white-space: nowrap;
        }
        .quick-btn:hover { background: rgba(99,102,241,0.12); border-color: rgba(99,102,241,0.3); color: #a5b4fc; transform: translateY(-1px); }

        /* ── TEXTAREA ── */
        .textarea-wrap { position: relative; margin-bottom: 14px; }
        textarea {
          width: 100%; padding: 14px 50px 32px 14px; border-radius: 12px; background: rgba(255,255,255,0.06);
          color: white; border: 1px solid rgba(255,255,255,0.15); font-size: 15px;
          font-family: 'Syne', sans-serif; resize: vertical; min-height: 110px;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s; outline: none; line-height: 1.6;
        }
        textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); background: rgba(255,255,255,0.08); }
        textarea::placeholder { color: #94a3b8; font-weight: 500; font-style: italic; }
        .char-count {
          position: absolute; bottom: 10px; left: 14px; font-size: 10px;
          font-family: 'JetBrains Mono', monospace; color: var(--muted); pointer-events: none;
        }

        /* ── VOICE BUTTON ── */
        .voice-btn {
          position: absolute; top: 10px; right: 10px;
          width: 34px; height: 34px; border-radius: 50%;
          background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3);
          color: #a5b4fc; font-size: 15px; cursor: pointer; transition: all 0.2s;
          display: flex; align-items: center; justify-content: center; z-index: 2;
        }
        .voice-btn:hover { background: rgba(99,102,241,0.25); transform: scale(1.1); }
        .voice-btn.listening {
          background: rgba(248,113,113,0.2); border-color: rgba(248,113,113,0.5);
          color: #f87171; animation: voicePulse 1.5s ease infinite;
          box-shadow: 0 0 16px rgba(248,113,113,0.2);
        }
        @keyframes voicePulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(248,113,113,0.3); }
          50% { box-shadow: 0 0 0 8px rgba(248,113,113,0); }
        }
        .voice-indicator {
          display: flex; align-items: center; gap: 8px; padding: 8px 12px;
          background: rgba(248,113,113,0.08); border: 1px solid rgba(248,113,113,0.2);
          border-radius: 8px; margin-bottom: 12px; font-size: 12px; color: #fca5a5;
          animation: fadeSlideUp 0.3s ease;
        }
        .voice-bars { display: flex; gap: 2px; align-items: center; }
        .voice-bar { width: 3px; border-radius: 3px; background: #f87171; animation: voiceBar 0.6s ease-in-out infinite alternate; }
        .voice-bar:nth-child(1) { height: 8px; animation-delay: 0s; }
        .voice-bar:nth-child(2) { height: 14px; animation-delay: 0.15s; }
        .voice-bar:nth-child(3) { height: 10px; animation-delay: 0.3s; }
        .voice-bar:nth-child(4) { height: 16px; animation-delay: 0.1s; }
        .voice-bar:nth-child(5) { height: 6px; animation-delay: 0.25s; }
        @keyframes voiceBar { to { height: 4px; } }

        /* ── ERROR ── */
        .error-msg {
          display: flex; align-items: center; gap: 8px; padding: 10px 14px;
          border-radius: 10px; background: rgba(248,113,113,0.1);
          border: 1px solid rgba(248,113,113,0.25); color: #fca5a5; font-size: 13px;
          margin-bottom: 14px; animation: shake 0.35s ease;
        }
        @keyframes shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }

        /* ── BUTTONS ── */
        .btn-row { display: flex; gap: 10px; flex-wrap: wrap; }
        .btn-primary {
          flex: 1; min-width: 140px; padding: 14px 20px; border-radius: 12px;
          background: linear-gradient(135deg, #6366f1 0%, #818cf8 100%);
          color: white; border: none; font-family: 'Syne', sans-serif;
          font-size: 14px; font-weight: 700; cursor: pointer;
          transition: all 0.2s; position: relative; overflow: hidden;
        }
        .btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 28px var(--accent-glow); }
        .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
        .btn-primary .shimmer {
          position: absolute; top: 0; left: -100%; width: 60%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
          animation: shimmer 2s ease infinite;
        }
        @keyframes shimmer { to { left: 200%; } }

        .btn-secondary {
          padding: 14px 20px; border-radius: 12px; background: transparent;
          color: var(--text); border: 1px solid var(--border); font-family: 'Syne', sans-serif;
          font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s;
          white-space: nowrap;
        }
        .btn-secondary:hover { background: var(--surface-hover); border-color: rgba(255,255,255,0.15); transform: translateY(-1px); }

        /* ── LOADING ── */
        .loading-state { display: flex; align-items: center; justify-content: center; gap: 8px; }
        .spinner {
          width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3);
          border-top-color: white; border-radius: 50%; animation: spin 0.7s linear infinite; flex-shrink: 0;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ── RESULT CARD ── */
        .result-card { margin-top: 16px; animation: fadeSlideUp 0.6s cubic-bezier(0.34,1.56,0.64,1) both; }

        .result-header {
          display: flex; align-items: center; justify-content: space-between;
          margin-bottom: 20px; flex-wrap: wrap; gap: 6px;
        }
        .result-title { font-size: 16px; font-weight: 700; }
        .result-date { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--muted); }

        /* ── SCORE RING ── */
        .score-ring-container {
          position: relative; width: 116px; height: 116px;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .score-ring-container svg { position: absolute; inset: 0; }
        .score-ring-label { display: flex; align-items: baseline; gap: 1px; position: relative; z-index: 1; }
        .score-number { font-size: 28px; font-weight: 800; letter-spacing: -0.04em; }
        .score-pct { font-size: 13px; color: var(--muted); font-weight: 500; }

        .score-section {
          display: flex; align-items: center; gap: 20px; margin-bottom: 20px;
          padding: 18px; background: rgba(0,0,0,0.2); border-radius: 14px;
          border: 1px solid var(--border); flex-wrap: wrap;
        }
        .score-info { flex: 1; min-width: 0; }
        .score-label { font-size: 10px; font-family: 'JetBrains Mono', monospace; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); margin-bottom: 5px; }
        .score-desc { font-size: 20px; font-weight: 700; }
        .score-sub { font-size: 12px; color: var(--muted); margin-top: 3px; line-height: 1.4; }

        /* ── BREAKDOWN ── */
        .breakdown-list { margin-bottom: 20px; padding: 16px; background: rgba(0,0,0,0.15); border-radius: 14px; border: 1px solid rgba(255,255,255,0.05); }
        .breakdown-title { font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px; font-family: 'Syne', sans-serif;}
        .breakdown-item { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed rgba(255,255,255,0.05); }
        .breakdown-item:last-child { border-bottom: none; }
        .bd-category { font-size: 13px; font-weight: 500; color: rgba(255,255,255,0.8); }
        .bd-points { font-size: 13px; font-weight: 700; }
        .bd-points.pos { color: #4ade80; }
        .bd-points.neg { color: #f87171; }

        /* ── NEW ELEMENTS ── */
        .behavior-tags { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; margin-bottom: -10px; }
        .btag { padding: 4px 10px; border-radius: 100px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); font-size: 11px; font-family: 'Syne', sans-serif; font-weight: 600; color: #cbd5e1; }
        
        .suggested-section { margin-top: 20px; padding: 16px; background: linear-gradient(135deg, rgba(74,222,128,0.05), rgba(56,189,248,0.05)); border-radius: 14px; border: 1px dashed rgba(74,222,128,0.2); }
        .suggested-title { font-size: 12px; font-weight: 800; color: #4ade80; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 10px; }
        .suggested-item { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; color: #e2e8f0; margin-bottom: 6px; }
        .suggested-item::before { content: '🎯'; font-size: 12px; }

        .chat-expanded { padding: 0 16px; width: auto; min-width: 120px; border-radius: 100px; font-family: 'Syne', sans-serif; font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px; }
        .chat-suggestions { display: flex; flex-direction: column; gap: 6px; padding: 0 12px 12px; }
        .chat-sug-btn { text-align: left; background: rgba(99,102,241,0.1); border: 1px solid rgba(99,102,241,0.2); color: #a5b4fc; padding: 8px 12px; border-radius: 8px; font-size: 12px; font-family: 'Syne', sans-serif; cursor: pointer; transition: background 0.2s; }
        .chat-sug-btn:hover { background: rgba(99,102,241,0.2); }


        /* ── METRICS GRID ── */
        .metrics-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 20px; }
        .metric {
          background: rgba(0,0,0,0.22); border: 1px solid var(--border); border-radius: 12px;
          padding: 12px 8px; text-align: center; transition: all 0.2s; animation: fadeSlideUp 0.5s ease both;
        }
        .metric.active { border-color: rgba(99,102,241,0.35); background: rgba(99,102,241,0.07); }
        .metric:hover { transform: translateY(-2px); }
        .metric-icon { font-size: 18px; margin-bottom: 4px; }
        .metric-label { font-size: 9px; font-family: 'JetBrains Mono', monospace; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 3px; }
        .metric-value { font-size: 12px; font-weight: 700; }

        /* ── INSIGHTS ── */
        .insights-section { margin-top: 4px; }
        .insights-header {
          display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
          font-size: 11px; font-family: 'JetBrains Mono', monospace; letter-spacing: 0.08em;
          text-transform: uppercase; color: var(--muted);
        }
        .insight-item {
          display: flex; align-items: flex-start; gap: 10px; padding: 12px;
          background: rgba(0,0,0,0.22); border-radius: 10px; border-left: 3px solid var(--accent);
          margin-bottom: 8px; font-size: 13px; line-height: 1.55; animation: fadeSlideUp 0.4s ease both;
          transition: transform 0.2s;
        }
        .insight-item:hover { transform: translateX(3px); }

        /* ── SCROLLBAR ── */
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.18); }

        /* ── RESPONSIVE: TABLET / HALF-SCREEN ── */
        @media (max-width: 768px) {
          :root { --nav-height: 56px; }
          .page { padding-left: 14px; padding-right: 14px; }
        }

        /* ── RESPONSIVE: MOBILE ── */
        @media (max-width: 480px) {
          :root { --nav-height: 54px; }
          .page { padding-left: 12px; padding-right: 12px; padding-bottom: 80px; }

          .nav-btn { padding: 6px 11px; font-size: 12px; }
          .nav-logo-txt { display: none; }

          .bottom-nav { display: flex; }
          .contact-fab { bottom: 85px; }
          .chat-fab { bottom: 85px; }

          .headline { font-size: clamp(24px, 8vw, 34px); }
          .sub { font-size: 13px; }

          .card { padding: 18px 16px; border-radius: 16px; }
          .quote-banner { padding: 12px 14px; margin-bottom: 18px; }

          .mood-btn { padding: 8px 6px; }
          .mood-emoji { font-size: 18px; }
          .mood-txt { font-size: 9px; }

          textarea { font-size: 14px; min-height: 100px; }

          .btn-row { flex-direction: column; }
          .btn-primary, .btn-secondary { width: 100%; text-align: center; min-width: unset; }

          .score-section { flex-direction: column; align-items: center; gap: 16px; text-align: center; }
          .score-info { text-align: center; }

          .metrics-grid { grid-template-columns: repeat(3, 1fr); gap: 6px; }
          .metric { padding: 10px 6px; }
          .metric-icon { font-size: 16px; }

          .insight-item { font-size: 12px; padding: 10px; }
          .result-header { flex-direction: column; align-items: flex-start; gap: 4px; }
        }

        /* ── TINY PHONES ── */
        @media (max-width: 360px) {
          .metrics-grid { grid-template-columns: repeat(2, 1fr); }
          .mood-row { gap: 4px; }
          .mood-btn { min-width: 48px; }
          .nav-btn-logout { display: none; }
        }

        /* ── SOCIAL LINKS ── */
        .social-link {
          display: flex; align-items: center; justify-content: center;
          width: 32px; height: 32px; border-radius: 8px;
          color: var(--muted); transition: all 0.2s;
          background: var(--surface); border: 1px solid var(--border);
          text-decoration: none;
        }
        .social-link:hover { color: white; background: var(--surface-hover); transform: translateY(-1px); border-color: rgba(255,255,255,0.15); }

        /* ── CHATBOT FAB ── */
        .chat-fab {
          position: fixed; bottom: 24px; right: 24px; z-index: 200;
          width: 52px; height: 52px; border-radius: 50%;
          background: linear-gradient(135deg, #6366f1 0%, #818cf8 100%);
          border: none; color: white; font-size: 22px;
          cursor: pointer; display: flex; align-items: center; justify-content: center;
          box-shadow: 0 6px 24px rgba(99,102,241,0.45);
          transition: all 0.3s cubic-bezier(0.34,1.56,0.64,1);
          animation: fabPulse 3s ease infinite;
        }
        .chat-fab:hover { transform: scale(1.1); box-shadow: 0 8px 32px rgba(99,102,241,0.6); }
        @keyframes fabPulse { 0%,100% { box-shadow: 0 6px 24px rgba(99,102,241,0.45); } 50% { box-shadow: 0 6px 32px rgba(99,102,241,0.65), 0 0 0 8px rgba(99,102,241,0.08); } }

        /* ── CHAT WINDOW ── */
        .chat-window {
          position: fixed; bottom: 88px; right: 24px; z-index: 200;
          width: 340px; max-height: 440px;
          background: rgba(12,16,28,0.97); border: 1px solid var(--border);
          border-radius: 20px; display: flex; flex-direction: column;
          backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
          box-shadow: 0 20px 60px rgba(0,0,0,0.5);
          animation: chatSlideUp 0.35s cubic-bezier(0.34,1.56,0.64,1);
          overflow: hidden;
        }
        @keyframes chatSlideUp { from { opacity: 0; transform: translateY(20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .chat-header {
          display: flex; align-items: center; gap: 8px; padding: 14px 16px;
          border-bottom: 1px solid var(--border);
          background: rgba(99,102,241,0.08);
        }
        .chat-header-icon { font-size: 18px; }
        .chat-header-title { font-size: 13px; font-weight: 700; flex: 1; }
        .chat-close { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 14px; padding: 4px; border-radius: 6px; transition: all 0.2s; }
        .chat-close:hover { color: white; background: var(--surface-hover); }
        .chat-body {
          flex: 1; overflow-y: auto; padding: 14px; display: flex;
          flex-direction: column; gap: 8px; max-height: 300px;
        }
        .chat-msg {
          padding: 10px 14px; border-radius: 14px; font-size: 13px;
          line-height: 1.5; max-width: 85%; animation: fadeSlideUp 0.3s ease;
        }
        .chat-msg.bot {
          background: rgba(99,102,241,0.12); border: 1px solid rgba(99,102,241,0.2);
          align-self: flex-start; border-bottom-left-radius: 4px;
        }
        .chat-msg.user {
          background: rgba(255,255,255,0.08); border: 1px solid var(--border);
          align-self: flex-end; border-bottom-right-radius: 4px; color: #a5b4fc;
        }
        .chat-input-row {
          display: flex; gap: 8px; padding: 12px; border-top: 1px solid var(--border);
        }
        .chat-input {
          flex: 1; padding: 10px 14px; border-radius: 10px;
          background: rgba(0,0,0,0.3); border: 1px solid var(--border);
          color: var(--text); font-size: 13px; font-family: 'Syne', sans-serif;
          outline: none; transition: border-color 0.2s;
        }
        .chat-input:focus { border-color: var(--accent); }
        .chat-input::placeholder { color: var(--muted); }
        .chat-send {
          width: 38px; height: 38px; border-radius: 10px;
          background: linear-gradient(135deg, #6366f1, #818cf8);
          border: none; color: white; font-size: 16px; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s; flex-shrink: 0;
        }
        .chat-send:hover:not(:disabled) { transform: scale(1.05); }
        .chat-send:disabled { opacity: 0.5; cursor: not-allowed; }

        .header { margin-bottom: 28px; }
        .header-top-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
        .user-mini-badge {
          display: flex; align-items: center; gap: 8px; padding: 4px 12px;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
          border-radius: 100px; font-size: 10px; font-weight: 800; color: #a5b4fc;
          position: relative; overflow: hidden; cursor: pointer; transition: all 0.2s;
        }
        .user-mini-badge:hover { background: rgba(99,102,241,0.1); transform: translateY(-1px); }
        .mini-xp-fill {
          position: absolute; left: 0; bottom: 0; height: 2px;
          background: #6366f1; transition: width 1s ease;
        }

        .mood-section { margin-bottom: 24px; }
        .section-label { display: block; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px; font-family: 'Syne', sans-serif; }
        .mood-row { display: flex; justify-content: space-between; gap: 8px; }
        .mood-btn {
          flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px;
          padding: 10px 4px; border-radius: 12px; background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.06); cursor: pointer; transition: all 0.2s;
        }
        .mood-btn:hover { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
        .mood-btn.selected { background: rgba(99,102,241,0.15); border-color: #6366f1; box-shadow: 0 0 15px rgba(99,102,241,0.2); }
        .mood-emoji { font-size: 20px; }
        .mood-txt { font-size: 10px; font-weight: 600; color: var(--muted); }
        .mood-btn.selected .mood-txt { color: white; }

        .quick-section { margin-bottom: 24px; }
        .quick-row { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; margin-right: -16px; scrollbar-width: none; }
        .quick-row::-webkit-scrollbar { display: none; }
        .quick-btn {
          flex: 0 0 auto; display: flex; align-items: center; gap: 8px;
          padding: 8px 16px; border-radius: 100px; background: #111827;
          border: 1px solid rgba(255,255,255,0.08); color: white;
          font-family: 'Syne', sans-serif; font-size: 12px; font-weight: 600;
          cursor: pointer; transition: all 0.2s;
        }
        .quick-btn:hover { background: #1f2937; transform: translateY(-2px); border-color: rgba(255,255,255,0.15); }
        .quick-btn.selected { background: rgba(99,102,241,0.25); border-color: #818cf8; color: white; box-shadow: 0 0 0 2px rgba(99,102,241,0.4), 0 0 20px rgba(99,102,241,0.2); }
        .q-icon { font-size: 16px; }

        .input-box { position: relative; margin-bottom: 24px; }
        .textarea-glow { 
          position: absolute; inset: -1px; background: linear-gradient(135deg, #6366f1, #818cf8);
          border-radius: 16px; opacity: 0; transition: opacity 0.3s; z-index: -1;
        }
        .text-input:focus + .textarea-glow { opacity: 0.35; }
        .text-input { 
          width: 100%; min-height: 120px; background: #0f172a; border: 1px solid rgba(255,255,255,0.1);
          border-radius: 16px; color: var(--text); padding: 20px; font-family: 'Syne', sans-serif;
          font-size: 16px; line-height: 1.6; outline: none; resize: none; transition: border-color 0.2s;
        }

        .contact-fab {
          position: fixed; bottom: 32px; left: 32px;
          width: 56px; height: 56px; border-radius: 18px;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
          color: white; font-size: 24px; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 12px 32px rgba(0,0,0,0.4); backdrop-filter: blur(10px);
          transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); z-index: 1000;
        }
        .contact-fab:hover { transform: scale(1.08) translateY(-4px); background: rgba(255,255,255,0.1); }
        .contact-window {
          position: fixed; bottom: 100px; left: 32px;
          width: 300px; background: #0c111d; border: 1px solid rgba(255,255,255,0.1);
          border-radius: 20px; box-shadow: 0 20px 50px rgba(0,0,0,0.5);
          overflow: hidden; z-index: 1000; display: flex; flex-direction: column;
          animation: slideUp 0.3s ease-out;
        }
        .contact-header { padding: 16px 20px; background: rgba(255,255,255,0.02); border-bottom: 1px solid rgba(255,255,255,0.05); }
        .contact-body { padding: 20px; }
        .contact-info-item { margin-bottom: 12px; display: flex; flex-direction: column; gap: 2px; }
        .info-label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; font-family: 'Syne', sans-serif; }
        .info-val { font-size: 14px; color: white; font-weight: 500; }
        .contact-socials { display: flex; gap: 12px; margin-top: 16px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 16px; }
        .social-link { color: var(--muted); transition: color 0.2s; }
        .social-link:hover { color: #818cf8; }

        /* ── BOTTOM NAVIGATION ── */
        .bottom-nav {
          display: none; position: fixed; bottom: 0; left: 0; right: 0; z-index: 900;
          background: rgba(15,23,42,0.85); backdrop-filter: blur(12px); border-top: 1px solid var(--border);
          padding: 8px 16px; justify-content: space-around; align-items: center; padding-bottom: max(8px, env(safe-area-inset-bottom));
        }
        .bnav-btn {
          display: flex; flex-direction: column; align-items: center; gap: 4px; border: none; background: transparent;
          color: var(--muted); font-size: 10px; font-weight: 600; font-family: 'Syne', sans-serif; cursor: pointer; transition: color 0.2s;
        }
        .bnav-btn.active, .bnav-btn:hover { color: #818cf8; }
        .bnav-icon { font-size: 20px; }

        /* ── FOCUS MODE MODAL ── */
        .focus-overlay {
          position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,0.8); backdrop-filter: blur(8px);
          display: flex; align-items: center; justify-content: center; animation: fadeIn 0.3s ease;
        }
        .focus-modal {
          background: #0f172a; padding: 40px; border-radius: 24px; border: 1px solid var(--border);
          text-align: center; position: relative; width: 90%; max-width: 360px;
        }
        .focus-title { font-size: 24px; font-weight: 800; color: white; margin-bottom: 8px; }
        .focus-sub { font-size: 12px; color: var(--muted); margin-bottom: 24px; }
        .focus-timer { font-size: 64px; font-weight: 800; font-variant-numeric: tabular-nums; margin-bottom: 32px; font-family: 'JetBrains Mono', monospace; color: #a5b4fc; text-shadow: 0 0 20px rgba(165,180,252,0.3); }
        .focus-controls { display: flex; gap: 12px; }
        .focus-btn { flex: 1; padding: 14px; border-radius: 12px; font-size: 14px; font-weight: 700; cursor: pointer; border: none; transition: all 0.2s; }
        .focus-btn.primary { background: linear-gradient(135deg, #6366f1, #818cf8); color: white; }
        .focus-btn.secondary { background: rgba(255,255,255,0.1); color: white; }
        .focus-close { position: absolute; top: 16px; right: 16px; background: none; border: none; font-size: 20px; color: var(--muted); cursor: pointer; }
        @media (max-width: 480px) {
          .chat-window { width: calc(100vw - 32px); right: 16px; bottom: 80px; }
          .chat-fab { bottom: 24px; right: 24px; width: 48px; height: 48px; font-size: 20px; }
          .contact-fab { bottom: 24px; left: 24px; width: 48px; height: 48px; font-size: 20px; }
          .contact-window { width: calc(100vw - 32px); left: 16px; bottom: 80px; }
          .social-link { width: 32px; height: 32px; border-radius: 8px; }
        }
      `}</style>


      {/* Top Navigation */}
      <nav className="top-nav">
        <div className="top-nav-left">
          <div className="nav-logo-icon">✦</div>
          <span className="nav-logo-txt">HabitAI</span>
        </div>
        <div className="top-nav-right">
          <button className="nav-btn nav-btn-primary" onClick={() => window.location.href = "/dashboard"}>
            Dashboard
          </button>
          <button className="nav-btn nav-btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </nav>

      <div className="aurora" aria-hidden="true" />
      <ParticleField />

      <main className="page">
        <div className="wrap">

          {/* Motivational Quote */}
          {quote?.text && quote?.author ? (
            <div className="quote-banner">
              <div className="quote-text">&ldquo;{quote.text}&rdquo;</div>
              <div className="quote-author">— {quote.author}</div>
            </div>
          ) : null}

          {/* Header */}
          <div className="header">
            <div className="header-top-row">
              <div className="badge">
                <div className="badge-dot" />
                AI-Powered · Live
              </div>
              {userData && (
                <div className="user-mini-badge" onClick={() => window.location.href='/dashboard'}>
                  <div className="mini-xp-fill" style={{ width: `${(userData.xp % 100)}%` }} />
                  <span>LVL {userData.level}</span>
                </div>
              )}
            </div>
            <h1 className="headline">Track Your<br />Daily Habits</h1>
            <p className="sub">Write your day, get instant AI insights and a habit score</p>
          </div>

          {/* Input Card */}
          <div className="card">

            {/* Mood Selector */}
            <div className="mood-section">
              <span className="section-label">How are you feeling?</span>
              <div className="mood-row">
                {MOODS.map((m) => (
                  <button
                    key={m.value}
                    className={`mood-btn ${selectedMood === m.value ? "selected" : ""}`}
                    onClick={() => setSelectedMood(selectedMood === m.value ? "" : m.value)}
                    aria-pressed={selectedMood === m.value}
                  >
                    <span className="mood-emoji">{m.emoji}</span>
                    <span className="mood-txt">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Habit Buttons */}
            <div className="quick-section">
              <span className="section-label">One-Tap Habits</span>
              <div className="quick-row">
                {QUICK_HABITS.map((h, i) => {
                  const isSelected = text.toLowerCase().includes(h.value.toLowerCase());
                  return (
                    <button key={i} className={`quick-btn ${isSelected ? "selected" : ""}`} onClick={() => logQuickHabit(h.value)}>
                      <span className="q-icon">{h.icon}</span>
                      <span className="q-label">{h.label} {isSelected && "✅"}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Textarea */}
            <span className="section-label">Today&apos;s Entry</span>
            <div className="textarea-wrap">
              <textarea
                ref={textareaRef}
                rows={4}
                placeholder="e.g. Studied 3 hours for exams, went to the gym, slept 7 hours..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Today's habit entry"
              />
              {supported && (
                <button
                  className={`voice-btn ${isListening ? "listening" : ""}`}
                  onClick={isListening ? stopListening : startListening}
                  title={isListening ? "Stop recording" : "Start voice input"}
                  type="button"
                  aria-label={isListening ? "Stop voice recording" : "Start voice input"}
                >
                  {isListening ? "⏹" : "🎤"}
                </button>
              )}
              <span className="char-count">{text.length} chars</span>
            </div>

            {/* Voice indicator */}
            {isListening && (
              <div className="voice-indicator" role="status" aria-live="polite">
                <div className="voice-bars" aria-hidden="true">
                  <div className="voice-bar" />
                  <div className="voice-bar" />
                  <div className="voice-bar" />
                  <div className="voice-bar" />
                  <div className="voice-bar" />
                </div>
                Listening… speak your habits
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="error-msg" role="alert">
                <span aria-hidden="true">⚠</span> {error}
              </div>
            )}

            {/* Action Buttons */}
            <div className="btn-row">
              <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
                <div className="shimmer" aria-hidden="true" />
                {loading ? (
                  <span className="loading-state">
                    <span className="spinner" aria-hidden="true" />
                    Analyzing with AI…
                  </span>
                ) : (
                  "✦ Analyze My Day"
                )}
              </button>
              <button className="btn-secondary" onClick={() => window.location.href = "/dashboard"}>
                Dashboard →
              </button>
            </div>
          </div>

          {/* Result Card */}
          {result && (
            <div className="card result-card">
              <div className="result-header">
                <span className="result-title">Today&apos;s Analysis</span>
                <span className="result-date">
                  {result.data.timestamp || new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </span>
              </div>

              <div className="score-section" style={{ marginBottom: "12px" }}>
                <ScoreRing score={score} color={getScoreColor()} />
                <div className="score-info">
                  <div className="score-label">Habit Score</div>
                  <div className="score-desc" style={{ color: getScoreColor() }}>
                    {score >= 70 ? "Excellent" : score >= 40 ? "Good Progress" : "Needs Work"}
                  </div>
                  <div className="score-sub">
                    {score >= 70 ? "You're crushing your goals 🔥" : score >= 40 ? "Keep up the momentum" : "Small steps count too"}
                  </div>

                  {/* Behavior Tags */}
                  {result.data.behavior_tags && result.data.behavior_tags.length > 0 && (
                    <div className="behavior-tags">
                      {result.data.behavior_tags.map((tag: string, i: number) => (
                        <span key={i} className="btag">{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Why This Happened */}
              {result.data.score_breakdown && result.data.score_breakdown.length > 0 && (
                <div className="breakdown-list" style={{ marginTop: 0 }}>
                  <div className="breakdown-title">Why this happened?</div>
                  {result.data.score_breakdown.map((b: any, i: number) => (
                    <div key={i} className="breakdown-item">
                      <span className="bd-category">{b.category}</span>
                      <span className={`bd-points ${b.points.startsWith("-") ? "neg" : "pos"}`}>{b.points}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="metrics-grid">
                {metrics.map((m, i) => (
                  <div key={i} className={`metric ${m.active ? "active" : ""}`} style={{ animationDelay: `${i * 0.07}s` }}>
                    <div className="metric-icon" aria-hidden="true">{m.icon}</div>
                    <div className="metric-label">{m.label}</div>
                    <div className="metric-value">{String(m.value)}</div>
                  </div>
                ))}
              </div>

              {result.data.insights?.length > 0 && (
                <div className="insights-section">
                  <div className="insights-header">
                    <span aria-hidden="true">🤖</span> AI Insights
                  </div>
                  {result.data.insights.map((insight: string, i: number) => (
                    <div key={i} className="insight-item" style={{ animationDelay: `${i * 0.1}s` }}>
                      {insight}
                    </div>
                  ))}
                </div>
              )}

              {result.data.suggested_habits && result.data.suggested_habits.length > 0 && (
                <div className="suggested-section">
                  <div className="suggested-title">🌱 Next Steps</div>
                  {result.data.suggested_habits.map((sug: string, i: number) => (
                    <div key={i} className="suggested-item">{sug}</div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>

      {/* Chatbot Widget */}
      <button className={`chat-fab ${!chatOpen ? 'chat-expanded' : ''}`} onClick={() => setChatOpen(!chatOpen)} title="Chat with HabitAI" aria-label="Open chatbot">
        {chatOpen ? "✕" : "💬 Ask AI"}
      </button>

      {chatOpen && (
        <div className="chat-window">
          <div className="chat-header">
            <span className="chat-header-icon">🤖</span>
            <span className="chat-header-title">HabitAI</span>
            <button className="chat-close" onClick={() => setChatOpen(false)}>✕</button>
          </div>
          <div className="chat-body">
            {chatMessages.length === 1 && (
              <div className="chat-suggestions">
                <button className="chat-sug-btn" onClick={() => { setChatInput("How can I improve today?"); sendChatMessage(); }}>How can I improve today?</button>
                <button className="chat-sug-btn" onClick={() => { setChatInput("Why did my score drop?"); sendChatMessage(); }}>Why did my score drop?</button>
              </div>
            )}
            {chatMessages.map((msg, i) => (

              <div key={i} className={`chat-msg ${msg.role}`}>
                {msg.text}
              </div>
            ))}
            {chatLoading && <div className="chat-msg bot">Thinking... 🔄</div>}
            <div ref={chatEndRef} />
          </div>
          <div className="chat-input-row">
            <input
              className="chat-input"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendChatMessage()}
              placeholder="Ask about habits..."
            />
            <button className="chat-send" onClick={sendChatMessage} disabled={chatLoading}>→</button>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        <button className="bnav-btn active" onClick={() => window.scrollTo(0,0)}>
          <span className="bnav-icon">＋</span>Home
        </button>
        <button className="bnav-btn" onClick={() => setFocusMode(true)}>
          <span className="bnav-icon">⏱</span>Focus
        </button>
        <button className="bnav-btn" onClick={() => setChatOpen(!chatOpen)}>
          <span className="bnav-icon">🤖</span>AI Coach
        </button>
        <button className="bnav-btn" onClick={() => window.location.href='/dashboard'}>
          <span className="bnav-icon">📊</span>Insights
        </button>
      </nav>

      {/* Focus Mode Overlay */}
      {focusMode && (
        <div className="focus-overlay">
          <div className="focus-modal">
            <h2 className="focus-title">Deep Focus</h2>
            <p className="focus-sub">Pomodoro Timer (25m)</p>
            <div className="focus-timer">{formatTime(timeLeft)}</div>
            <div className="focus-controls">
              <button className="focus-btn primary" onClick={() => setFocusActive(!focusActive)}>
                {focusActive ? "Pause" : "Start"}
              </button>
              <button className="focus-btn secondary" onClick={finishFocus}>Stop & Log</button>
            </div>
            <button className="focus-close" onClick={() => setFocusMode(false)}>✕</button>
          </div>
        </div>
      )}

      {/* Developer Contact Widget */}
      <button className="contact-fab" onClick={() => setContactOpen(!contactOpen)} title="Contact Developer" aria-label="Developer Contact">
        {contactOpen ? "✕" : "👨‍💻"}
      </button>

      {contactOpen && (
        <div className="contact-window">
          <div className="contact-header">
            <span style={{ fontWeight: 700 }}>Developer Contact</span>
          </div>
          <div className="contact-body">
            <div className="contact-info-item">
              <span className="info-label">Developer:</span>
              <span className="info-val">Sumit Dinday</span>
            </div>
            <div className="contact-info-item">
              <span className="info-label">Call:</span>
              <span className="info-val">9625059997</span>
            </div>
            <div className="contact-info-item">
              <span className="info-label">Email:</span>
              <span className="info-val">dindaysumit08@gmail.com</span>
            </div>
            <div className="contact-socials">
              <a href="https://github.com/sumitdinday" target="_blank" rel="noopener noreferrer" className="social-link" title="GitHub">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
              </a>
              <a href="https://www.linkedin.com/in/sumit-dinday-3535b7302/" target="_blank" rel="noopener noreferrer" className="social-link" title="LinkedIn">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}