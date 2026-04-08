"use client";

import { useState, useEffect, useRef } from "react";
import axios from "axios";
import API_BASE from "../config";
import { GoogleLogin } from "@react-oauth/google";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [particles, setParticles] = useState<React.CSSProperties[]>([]);
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => setMounted(true), 80);
    setTimeout(() => usernameRef.current?.focus(), 500);
    requestAnimationFrame(() => {
      setParticles(
        Array.from({ length: 18 }).map(() => ({
          left: `${5 + Math.random() * 90}%`,
          bottom: `${Math.random() * 20}%`,
          width: `${2 + Math.random() * 2.5}px`,
          height: `${2 + Math.random() * 2.5}px`,
          opacity: 0.15 + Math.random() * 0.3,
          animationDuration: `${7 + Math.random() * 7}s`,
          animationDelay: `${Math.random() * 9}s`,
        }))
      );
    });
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setError("Please fill in all fields");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/login`, { username, password });
      localStorage.setItem("token", res.data.access_token);
      setSuccess(true);
      setTimeout(() => { window.location.href = "/dashboard"; }, 900);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { detail?: string } } };
      if (axiosErr.response?.status === 401) {
        setError("Invalid username or password.");
      } else if (axiosErr.response?.data?.detail) {
        setError(axiosErr.response.data.detail);
      } else {
        setError("Connection failed. Is the server running?");
      }
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.post(`${API_BASE}/auth/google`, {
        token: credentialResponse.credential,
      });
      localStorage.setItem("token", res.data.access_token);
      setSuccess(true);
      setTimeout(() => { window.location.href = "/dashboard"; }, 900);
    } catch (err: unknown) {
      setError("Google Login failed. Please try again.");
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError("Google Login was unsuccessful.");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleLogin();
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@300;400;500&display=swap');

        *, *::before, *::after {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        :root {
          --bg: #050810;
          --surface: rgba(255,255,255,0.04);
          --border: rgba(255,255,255,0.08);
          --border-focus: rgba(99,102,241,0.6);
          --text: #e2e8f0;
          --muted: rgba(226,232,240,0.45);
          --accent: #6366f1;
          --accent-glow: rgba(99,102,241,0.3);
          --green: #4ade80;
          --red: #f87171;
          --card-max: 440px;
        }

        html, body {
          width: 100%;
          height: 100%;
        }

        body {
          background: var(--bg);
          color: var(--text);
          font-family: 'Syne', sans-serif;
          min-height: 100vh;
          min-height: 100dvh;
          overflow-x: hidden;
        }

        /* ── Aurora ── */
        .aurora {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
        }
        .aurora-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          opacity: 0.18;
        }
        .blob-1 {
          width: min(600px, 70vw);
          height: min(600px, 70vw);
          background: radial-gradient(circle, #6366f1, transparent 70%);
          top: -20%;
          left: -10%;
          animation: drift1 16s ease-in-out infinite alternate;
        }
        .blob-2 {
          width: min(500px, 60vw);
          height: min(500px, 60vw);
          background: radial-gradient(circle, #8b5cf6, transparent 70%);
          bottom: -15%;
          right: -10%;
          animation: drift2 20s ease-in-out infinite alternate;
        }
        .blob-3 {
          width: min(350px, 45vw);
          height: min(350px, 45vw);
          background: radial-gradient(circle, #06b6d4, transparent 70%);
          top: 50%;
          left: 60%;
          animation: drift3 13s ease-in-out infinite alternate;
          opacity: 0.09;
        }
        @keyframes drift1 { to { transform: translate(6%, 8%) scale(1.08); } }
        @keyframes drift2 { to { transform: translate(-5%, -6%) scale(1.12); } }
        @keyframes drift3 { to { transform: translate(-8%, 5%) scale(0.92); } }

        /* ── Grid overlay ── */
        .grid-overlay {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse 70% 70% at 50% 50%, black 30%, transparent 100%);
        }

        /* ── Particles ── */
        .particles {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
        }
        .p {
          position: absolute;
          border-radius: 50%;
          background: var(--accent);
          animation: rise linear infinite;
        }
        @keyframes rise {
          0%   { transform: translateY(0) scale(1); opacity: 0; }
          10%  { opacity: 1; }
          85%  { opacity: 0.5; }
          100% { transform: translateY(-100vh) scale(0.2); opacity: 0; }
        }

        /* ── Page wrapper ── */
        .page {
          position: relative;
          z-index: 1;
          min-height: 100vh;
          min-height: 100dvh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(16px, 4vw, 32px);
        }

        /* ── Card ── */
        .card {
          width: 100%;
          max-width: var(--card-max);
          background: rgba(255,255,255,0.03);
          border: 1px solid var(--border);
          border-radius: clamp(18px, 4vw, 28px);
          padding: clamp(28px, 6vw, 48px) clamp(24px, 6vw, 44px) clamp(24px, 5vw, 40px);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          position: relative;
          overflow: hidden;
          /* Prevent card from overflowing its container */
          box-sizing: border-box;

          opacity: 0;
          transform: translateY(28px) scale(0.97);
          transition: opacity 0.65s cubic-bezier(0.34,1.4,0.64,1),
                      transform 0.65s cubic-bezier(0.34,1.4,0.64,1);
        }
        .card.visible {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
        .card.success-state {
          border-color: rgba(74,222,128,0.3);
          box-shadow: 0 0 60px rgba(74,222,128,0.12);
          transition: border-color 0.5s ease, box-shadow 0.5s ease;
        }

        /* Top shine */
        .card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 10%;
          right: 10%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
          border-radius: 100%;
        }
        /* Bottom glow */
        .card::after {
          content: '';
          position: absolute;
          bottom: -60px;
          left: 50%;
          transform: translateX(-50%);
          width: 70%;
          height: 80px;
          background: var(--accent);
          opacity: 0.06;
          border-radius: 50%;
          filter: blur(30px);
          pointer-events: none;
        }

        /* ── Logo ── */
        .logo-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: clamp(24px, 5vw, 36px);
          gap: 14px;
        }
        .logo-icon {
          width: clamp(44px, 10vw, 56px);
          height: clamp(44px, 10vw, 56px);
          background: linear-gradient(135deg, #6366f1 0%, #818cf8 50%, #a5b4fc 100%);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: clamp(18px, 4vw, 24px);
          box-shadow: 0 8px 32px rgba(99,102,241,0.4), inset 0 1px 0 rgba(255,255,255,0.25);
          animation: logoFloat 4s ease-in-out infinite;
          flex-shrink: 0;
        }
        @keyframes logoFloat {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50%       { transform: translateY(-5px) rotate(2deg); }
        }
        .logo-text {
          text-align: center;
        }
        .logo-title {
          font-size: clamp(20px, 5vw, 26px);
          font-weight: 800;
          letter-spacing: -0.04em;
          background: linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.6) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          line-height: 1.1;
        }
        .logo-sub {
          font-size: clamp(11px, 2.5vw, 13px);
          color: var(--muted);
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.06em;
          margin-top: 4px;
        }

        /* ── Heading ── */
        .heading-block {
          text-align: center;
          margin-bottom: clamp(20px, 4vw, 28px);
          animation: fieldIn 0.5s ease 0.05s both;
        }
        .heading-title {
          font-size: clamp(16px, 3.5vw, 20px);
          font-weight: 700;
          color: var(--text);
          letter-spacing: -0.02em;
        }
        .heading-sub {
          font-size: clamp(11px, 2.5vw, 13px);
          color: var(--muted);
          margin-top: 4px;
          font-family: 'JetBrains Mono', monospace;
        }

        /* ── Divider ── */
        .divider {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: clamp(18px, 4vw, 24px);
          animation: fieldIn 0.5s ease 0.08s both;
        }
        .divider-line { flex: 1; height: 1px; background: var(--border); }
        .divider-txt {
          font-size: 10px;
          font-family: 'JetBrains Mono', monospace;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          white-space: nowrap;
          flex-shrink: 0;
        }

        /* ── Field ── */
        .field {
          margin-bottom: clamp(12px, 3vw, 16px);
          position: relative;
          animation: fieldIn 0.5s ease both;
          width: 100%;
        }
        .field:nth-child(1) { animation-delay: 0.1s; }
        .field:nth-child(2) { animation-delay: 0.18s; }
        @keyframes fieldIn {
          from { opacity: 0; transform: translateX(-10px); }
          to   { opacity: 1; transform: translateX(0); }
        }

        .field-label {
          display: block;
          font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: var(--muted);
          margin-bottom: 8px;
          transition: color 0.2s;
        }
        .field.is-focused .field-label { color: rgba(165,180,252,0.9); }

        .input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }
        .input-icon {
          position: absolute;
          left: 14px;
          font-size: 15px;
          opacity: 0.5;
          pointer-events: none;
          transition: opacity 0.2s;
          z-index: 1;
          line-height: 1;
        }
        .field.is-focused .input-icon { opacity: 0.9; }

        input {
          width: 100%;
          min-width: 0; /* prevent overflow on small screens */
          padding: clamp(12px, 3vw, 14px) clamp(12px, 3vw, 14px) clamp(12px, 3vw, 14px) 42px;
          border-radius: 12px;
          background: rgba(0,0,0,0.35);
          color: var(--text);
          border: 1px solid var(--border);
          font-size: clamp(14px, 3.5vw, 15px);
          font-family: 'Syne', sans-serif;
          outline: none;
          transition: border-color 0.25s, box-shadow 0.25s, background 0.25s;
          -webkit-text-fill-color: var(--text);
        }
        input::placeholder { color: var(--muted); font-size: clamp(13px, 3vw, 14px); }
        input:focus {
          border-color: var(--border-focus);
          box-shadow: 0 0 0 3px var(--accent-glow);
          background: rgba(0,0,0,0.5);
        }
        input:-webkit-autofill,
        input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 100px rgba(0,0,0,0.5) inset;
          -webkit-text-fill-color: var(--text) !important;
        }

        /* Focus underline bar */
        .field-bar {
          position: absolute;
          bottom: 0;
          left: 12px;
          right: 12px;
          height: 2px;
          background: linear-gradient(90deg, #6366f1, #a78bfa);
          border-radius: 2px;
          transform: scaleX(0);
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
          transform-origin: left;
          pointer-events: none;
        }
        .field.is-focused .field-bar { transform: scaleX(1); }

        /* Show password toggle */
        .eye-btn {
          position: absolute;
          right: 12px;
          background: none;
          border: none;
          color: var(--muted);
          cursor: pointer;
          padding: 6px;
          border-radius: 6px;
          font-size: 14px;
          line-height: 1;
          transition: color 0.2s, background 0.2s;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .eye-btn:hover { color: var(--text); background: rgba(255,255,255,0.06); }

        /* ── Error ── */
        .error-box {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 11px 14px;
          border-radius: 12px;
          background: rgba(248,113,113,0.08);
          border: 1px solid rgba(248,113,113,0.2);
          color: #fca5a5;
          font-size: clamp(12px, 3vw, 13px);
          margin-bottom: 14px;
          animation: shake 0.35s ease;
          word-break: break-word;
        }
        .error-box span { flex-shrink: 0; margin-top: 1px; }
        @keyframes shake {
          0%,100% { transform: translateX(0); }
          20%      { transform: translateX(-7px); }
          40%      { transform: translateX(7px); }
          60%      { transform: translateX(-4px); }
          80%      { transform: translateX(4px); }
        }

        /* ── Button ── */
        .btn {
          width: 100%;
          padding: clamp(13px, 3vw, 15px) 24px;
          border-radius: 14px;
          background: linear-gradient(135deg, #6366f1 0%, #818cf8 100%);
          color: white;
          border: none;
          font-family: 'Syne', sans-serif;
          font-size: clamp(14px, 3.5vw, 15px);
          font-weight: 700;
          cursor: pointer;
          letter-spacing: 0.01em;
          position: relative;
          overflow: hidden;
          margin-top: 8px;
          transition: transform 0.18s, box-shadow 0.18s, background 0.3s;
          animation: fieldIn 0.5s ease 0.28s both;
          box-shadow: 0 4px 20px rgba(99,102,241,0.3);
        }
        .btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 36px rgba(99,102,241,0.45);
        }
        .btn:active:not(:disabled) { transform: translateY(0); box-shadow: none; }
        .btn:disabled { cursor: not-allowed; opacity: 0.65; }
        .btn.is-success {
          background: linear-gradient(135deg, #22c55e 0%, #4ade80 100%) !important;
          box-shadow: 0 8px 30px rgba(74,222,128,0.35);
        }

        /* Shimmer */
        .btn-shimmer {
          position: absolute;
          top: 0;
          left: -100%;
          width: 55%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent);
          animation: shimmer 2.5s ease infinite;
          pointer-events: none;
        }
        @keyframes shimmer { to { left: 200%; } }

        /* Spinner */
        .spinner {
          display: inline-block;
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255,255,255,0.35);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.65s linear infinite;
          vertical-align: middle;
          margin-right: 8px;
          flex-shrink: 0;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ── Footer ── */
        .footer {
          text-align: center;
          margin-top: clamp(18px, 4vw, 24px);
          font-size: clamp(11px, 2.5vw, 12px);
          color: var(--muted);
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.04em;
          animation: fieldIn 0.5s ease 0.35s both;
        }
        .footer a {
          color: rgba(165,180,252,0.8);
          text-decoration: none;
          font-weight: 600;
          transition: color 0.2s;
        }
        .footer a:hover { color: white; }

        /* ── Floating badges ── */
        .floating-badges {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
        }
        .fbadge {
          position: absolute;
          background: rgba(255,255,255,0.025);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 100px;
          padding: 6px 14px;
          font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          color: rgba(255,255,255,0.2);
          white-space: nowrap;
          animation: badgeFloat linear infinite;
        }
        @keyframes badgeFloat {
          0%   { transform: translateY(0) rotate(var(--rot)); opacity: 0; }
          10%  { opacity: 1; }
          90%  { opacity: 0.7; }
          100% { transform: translateY(-110vh) rotate(var(--rot)); opacity: 0; }
        }

        /* ── Security badge row ── */
        .security-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          margin-top: clamp(14px, 3vw, 18px);
          animation: fieldIn 0.5s ease 0.4s both;
        }
        .sec-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--green);
          opacity: 0.7;
          animation: pulse 2s ease infinite;
        }
        @keyframes pulse {
          0%,100% { opacity: 0.7; transform: scale(1); }
          50%      { opacity: 1; transform: scale(1.3); }
        }
        .sec-text {
          font-size: 10px;
          font-family: 'JetBrains Mono', monospace;
          color: var(--muted);
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        /* ── Responsive ── */
        /* For half-screen / narrow viewports */
        @media (max-width: 520px) {
          .card {
            border-radius: 20px;
            max-width: 100%;
          }
          .blob-1, .blob-2, .blob-3 {
            opacity: 0.1;
          }
          .fbadge {
            display: none; /* hide floating badges on very small screens to reduce noise */
          }
        }

        /* For very short viewports (landscape mobile / split-screen) */
        @media (max-height: 600px) {
          .logo-wrap {
            flex-direction: row;
            gap: 12px;
            margin-bottom: 16px;
            justify-content: center;
          }
          .logo-text {
            text-align: left;
          }
          .logo-sub {
            margin-top: 2px;
          }
          .field {
            margin-bottom: 10px;
          }
          .heading-block {
            margin-bottom: 14px;
          }
          .security-row {
            margin-top: 10px;
          }
        }
      `}</style>

      {/* Backgrounds */}
      <div className="aurora">
        <div className="aurora-blob blob-1" />
        <div className="aurora-blob blob-2" />
        <div className="aurora-blob blob-3" />
      </div>
      <div className="grid-overlay" />

      {/* Particles */}
      <div className="particles">
        {particles.map((style, i) => (
          <div key={i} className="p" style={style} />
        ))}
      </div>

      {/* Floating ambient badges */}
      <div className="floating-badges">
        {[
          { text: "📚 3h study session", x: "8%",  dur: "22s", delay: "0s",  rot: "-3deg" },
          { text: "🔥 7-day streak",      x: "78%", dur: "28s", delay: "4s",  rot: "2deg"  },
          { text: "💪 Gym complete",       x: "55%", dur: "19s", delay: "9s",  rot: "-1deg" },
          { text: "⭐ Score 87%",          x: "25%", dur: "25s", delay: "2s",  rot: "3deg"  },
          { text: "😴 8h sleep",           x: "65%", dur: "21s", delay: "6s",  rot: "-2deg" },
        ].map((b, i) => (
          <div key={i} className="fbadge" style={{
            left: b.x,
            bottom: "-40px",
            animationDuration: b.dur,
            animationDelay: b.delay,
            "--rot": b.rot,
          } as React.CSSProperties}>{b.text}</div>
        ))}
      </div>

      {/* Main layout */}
      <div className="page">
        <div className={`card ${mounted ? "visible" : ""} ${success ? "success-state" : ""}`}>

          {/* Logo */}
          <div className="logo-wrap">
            <div className="logo-icon">✦</div>
            <div className="logo-text">
              <div className="logo-title">HabitAI</div>
              <div className="logo-sub">Track · Analyze · Improve</div>
            </div>
          </div>

          {/* Heading */}
          <div className="heading-block">
            <div className="heading-title">Welcome back</div>
            <div className="heading-sub">Sign in to continue your journey</div>
          </div>

          <div className="divider">
            <div className="divider-line" />
            <span className="divider-txt">credentials</span>
            <div className="divider-line" />
          </div>

          {/* Username */}
          <div className={`field ${focused === "username" ? "is-focused" : ""}`}>
            <label className="field-label">Username</label>
            <div className="input-wrap">
              <span className="input-icon">◈</span>
              <input
                ref={usernameRef}
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onFocus={() => setFocused("username")}
                onBlur={() => setFocused(null)}
                onKeyDown={handleKeyDown}
                autoComplete="username"
                disabled={loading || success}
              />
              <div className="field-bar" />
            </div>
          </div>

          {/* Password */}
          <div className={`field ${focused === "password" ? "is-focused" : ""}`}>
            <label className="field-label">Password</label>
            <div className="input-wrap">
              <span className="input-icon">🔒</span>
              <input
                type={showPass ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setFocused("password")}
                onBlur={() => setFocused(null)}
                onKeyDown={handleKeyDown}
                autoComplete="current-password"
                style={{ paddingRight: "44px" }}
                disabled={loading || success}
              />
              <div className="field-bar" />
              <button
                className="eye-btn"
                type="button"
                onClick={() => setShowPass(!showPass)}
                tabIndex={-1}
                aria-label={showPass ? "Hide password" : "Show password"}
              >
                {showPass ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="error-box" role="alert">
              <span>⚠</span> {error}
            </div>
          )}

          {/* CTA */}
          <button
            className={`btn ${success ? "is-success" : ""}`}
            onClick={handleLogin}
            disabled={loading || success}
          >
            <div className="btn-shimmer" />
            {success ? (
              "✓ Redirecting..."
            ) : loading ? (
              <><span className="spinner" />Signing in...</>
            ) : (
              "Sign In →"
            )}
          </button>

          <div style={{ margin: "20px 0", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ height: "1px", background: "rgba(255,255,255,0.1)", flex: 1 }} />
            <span style={{ margin: "0 10px", color: "rgba(255,255,255,0.3)", fontSize: "14px" }}>or continue with</span>
            <div style={{ height: "1px", background: "rgba(255,255,255,0.1)", flex: 1 }} />
          </div>

          <div style={{ display: "flex", justifyContent: "center", marginBottom: "20px" }}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              theme="filled_black"
              shape="pill"
            />
          </div>

          {/* Security indicator */}
          <div className="security-row">
            <div className="sec-dot" />
            <span className="sec-text">256-bit encrypted · Secure connection</span>
          </div>

          {/* Footer */}
          <div className="footer">
            Don&apos;t have an account?{" "}
            <a href="/register">Create one →</a>
          </div>
        </div>
      </div>
    </>
  );
}