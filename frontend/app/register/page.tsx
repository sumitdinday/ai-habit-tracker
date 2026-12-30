"use client";

import { useState, useEffect, useRef } from "react";
import { GOOGLE_SIGN_IN_ENABLED } from "../config";
import { authRequest, requireAccessToken, requireRegistrationResult, authErrorMessage } from "../auth-client";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";

export default function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [particles, setParticles] = useState<React.CSSProperties[]>([]);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => setMounted(true), 80);
    setTimeout(() => usernameRef.current?.focus(), 500);
    requestAnimationFrame(() => {
      setParticles(
        Array.from({ length: 18 }).map(() => ({
          left: `${5 + Math.random() * 90}%`,
          width: `${2 + Math.random() * 2.5}px`,
          height: `${2 + Math.random() * 2.5}px`,
          opacity: 0.15 + Math.random() * 0.3,
          animationDuration: `${7 + Math.random() * 7}s`,
          animationDelay: `${Math.random() * 9}s`,
        }))
      );
    });
  }, []);

  useEffect(() => {
    let strength = 0;
    if (password.length >= 6) strength += 1;
    if (password.length >= 10) strength += 1;
    if (/[A-Z]/.test(password)) strength += 1;
    if (/[0-9]/.test(password)) strength += 1;
    if (/[^A-Za-z0-9]/.test(password)) strength += 1;
    setPasswordStrength(strength);
  }, [password]);

  const getStrengthLabel = () => {
    if (password.length === 0) return "";
    if (passwordStrength <= 1) return "Weak";
    if (passwordStrength <= 3) return "Medium";
    return "Strong";
  };

  const getStrengthColor = () => {
    if (passwordStrength <= 1) return "#f87171";
    if (passwordStrength <= 3) return "#facc15";
    return "#4ade80";
  };

  const handleRegister = async () => {
    if (!username.trim() || !password.trim() || !confirmPassword.trim()) {
      setError("Please fill in all fields");
      return;
    }
    if (username.trim().length < 3) {
      setError("Username must be at least 3 characters");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setError("");
    setLoading(true);
    try {
      requireRegistrationResult(await authRequest("/register", { username, password }));
      setSuccess(true);
      setTimeout(() => { window.location.href = "/login"; }, 1500);
    } catch (err: unknown) {
      setError(authErrorMessage(err, "register"));
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    setLoading(true);
    setError("");
    try {
      if (!credentialResponse.credential) {
        setError("Google sign-in could not be verified.");
        setLoading(false);
        return;
      }
      const data = await authRequest("/auth/google", { token: credentialResponse.credential });
      localStorage.setItem("token", requireAccessToken(data));
      setSuccess(true);
      setTimeout(() => { window.location.href = "/dashboard"; }, 900);
    } catch (err: unknown) {
      setError(authErrorMessage(err, "google"));
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError("Google Sign-In was unsuccessful.");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleRegister();
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@300;400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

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
        }

        body {
          background: var(--bg);
          color: var(--text);
          font-family: 'Syne', sans-serif;
          min-height: 100vh;
          overflow-x: hidden;
        }

        .aurora {
          position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden;
        }
        .aurora-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          opacity: 0.18;
        }
        .blob-1 {
          width: 600px; height: 600px;
          background: radial-gradient(circle, #8b5cf6, transparent 70%);
          top: -200px; right: -150px;
          animation: drift1 16s ease-in-out infinite alternate;
        }
        .blob-2 {
          width: 500px; height: 500px;
          background: radial-gradient(circle, #6366f1, transparent 70%);
          bottom: -180px; left: -120px;
          animation: drift2 20s ease-in-out infinite alternate;
        }
        .blob-3 {
          width: 350px; height: 350px;
          background: radial-gradient(circle, #06b6d4, transparent 70%);
          top: 40%; left: 30%;
          animation: drift3 13s ease-in-out infinite alternate;
          opacity: 0.09;
        }
        @keyframes drift1 { to { transform: translate(-6%, 8%) scale(1.08); } }
        @keyframes drift2 { to { transform: translate(5%, -6%) scale(1.12); } }
        @keyframes drift3 { to { transform: translate(8%, -5%) scale(0.92); } }

        .grid-overlay {
          position: fixed; inset: 0; pointer-events: none; z-index: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse 60% 60% at 50% 50%, black 30%, transparent 100%);
        }

        .particles { position: fixed; inset: 0; pointer-events: none; z-index: 0; }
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

        .page {
          position: relative; z-index: 1;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
        }

        .card {
          width: 100%;
          max-width: 440px;
          background: rgba(255,255,255,0.03);
          border: 1px solid var(--border);
          border-radius: 28px;
          padding: 40px 36px 36px;
          backdrop-filter: blur(24px);
          position: relative;
          overflow: hidden;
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
          transition: all 0.5s ease;
        }
        .card::before {
          content: '';
          position: absolute;
          top: 0; left: 10%; right: 10%; height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
          border-radius: 100%;
        }
        .card::after {
          content: '';
          position: absolute;
          bottom: -60px; left: 50%;
          transform: translateX(-50%);
          width: 70%; height: 80px;
          background: #8b5cf6;
          opacity: 0.06;
          border-radius: 50%;
          filter: blur(30px);
        }

        .logo-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: 32px;
          gap: 14px;
        }
        .logo-icon {
          width: 56px; height: 56px;
          background: linear-gradient(135deg, #8b5cf6 0%, #a78bfa 50%, #c4b5fd 100%);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          box-shadow: 0 8px 32px rgba(139,92,246,0.4), inset 0 1px 0 rgba(255,255,255,0.25);
          animation: logoFloat 4s ease-in-out infinite;
        }
        @keyframes logoFloat {
          0%,100% { transform: translateY(0) rotate(0deg); }
          50%      { transform: translateY(-5px) rotate(-2deg); }
        }
        .logo-title {
          font-size: 26px;
          font-weight: 800;
          letter-spacing: -0.04em;
          background: linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.6) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .logo-sub {
          font-size: 13px;
          color: var(--muted);
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.06em;
          margin-top: -8px;
        }

        .field {
          margin-bottom: 14px;
          position: relative;
          animation: fieldIn 0.5s ease both;
        }
        .field:nth-child(1) { animation-delay: 0.1s; }
        .field:nth-child(2) { animation-delay: 0.18s; }
        .field:nth-child(3) { animation-delay: 0.26s; }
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
        .field.is-focused .field-label { color: rgba(196,181,253,0.9); }

        .input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .input-icon {
          position: absolute;
          left: 14px;
          font-size: 15px;
          opacity: 0.5;
          pointer-events: none;
          transition: opacity 0.2s;
          z-index: 1;
        }
        .field.is-focused .input-icon { opacity: 0.9; }

        input {
          width: 100%;
          padding: 14px 14px 14px 42px;
          border-radius: 12px;
          background: rgba(0,0,0,0.35);
          color: var(--text);
          border: 1px solid var(--border);
          font-size: 15px;
          font-family: 'Syne', sans-serif;
          outline: none;
          transition: border-color 0.25s, box-shadow 0.25s, background 0.25s;
          -webkit-text-fill-color: var(--text);
        }
        input::placeholder { color: var(--muted); font-size: 14px; }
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

        .field-bar {
          position: absolute;
          bottom: 0; left: 12px; right: 12px;
          height: 2px;
          background: linear-gradient(90deg, #8b5cf6, #c4b5fd);
          border-radius: 2px;
          transform: scaleX(0);
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
          transform-origin: left;
        }
        .field.is-focused .field-bar { transform: scaleX(1); }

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
        }
        .eye-btn:hover { color: var(--text); background: rgba(255,255,255,0.06); }

        /* Password strength */
        .strength-bar {
          display: flex;
          gap: 4px;
          margin-top: 8px;
          animation: fieldIn 0.5s ease 0.3s both;
        }
        .strength-segment {
          flex: 1;
          height: 3px;
          border-radius: 3px;
          background: rgba(255,255,255,0.08);
          transition: background 0.3s;
        }
        .strength-segment.active {
          background: var(--str-color);
        }
        .strength-label {
          display: flex;
          justify-content: flex-end;
          margin-top: 4px;
          font-size: 10px;
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.05em;
          transition: color 0.3s;
        }

        .error-box {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px 14px;
          border-radius: 12px;
          background: rgba(248,113,113,0.08);
          border: 1px solid rgba(248,113,113,0.2);
          color: #fca5a5;
          font-size: 13px;
          margin-bottom: 14px;
          animation: shake 0.35s ease;
        }
        @keyframes shake {
          0%,100% { transform: translateX(0); }
          20%      { transform: translateX(-7px); }
          40%      { transform: translateX(7px); }
          60%      { transform: translateX(-4px); }
          80%      { transform: translateX(4px); }
        }

        .btn {
          width: 100%;
          padding: 15px 24px;
          border-radius: 14px;
          background: linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%);
          color: white;
          border: none;
          font-family: 'Syne', sans-serif;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          letter-spacing: 0.01em;
          position: relative;
          overflow: hidden;
          margin-top: 8px;
          transition: transform 0.18s, box-shadow 0.18s, background 0.3s;
          animation: fieldIn 0.5s ease 0.34s both;
        }
        .btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 36px rgba(139,92,246,0.45);
        }
        .btn:active:not(:disabled) { transform: translateY(0); box-shadow: none; }
        .btn:disabled { cursor: not-allowed; opacity: 0.65; }
        .btn.is-success {
          background: linear-gradient(135deg, #22c55e 0%, #4ade80 100%) !important;
          box-shadow: 0 8px 30px rgba(74,222,128,0.35);
        }

        .btn-shimmer {
          position: absolute;
          top: 0; left: -100%; width: 55%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent);
          animation: shimmer 2.5s ease infinite;
        }
        @keyframes shimmer { to { left: 200%; } }

        .spinner {
          display: inline-block;
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.35);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.65s linear infinite;
          vertical-align: middle;
          margin-right: 8px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .footer {
          text-align: center;
          margin-top: 22px;
          font-size: 13px;
          color: var(--muted);
          font-family: 'Syne', sans-serif;
          letter-spacing: 0.02em;
          animation: fieldIn 0.5s ease 0.4s both;
        }
        .footer a {
          color: rgba(196,181,253,0.9);
          text-decoration: none;
          font-weight: 600;
          transition: color 0.2s;
        }
        .footer a:hover { color: white; }

        .success-msg {
          text-align: center;
          padding: 16px;
          animation: fieldIn 0.5s ease both;
        }
        .success-icon {
          font-size: 48px;
          margin-bottom: 12px;
          animation: logoFloat 2s ease-in-out infinite;
        }
        .success-title {
          font-size: 20px;
          font-weight: 700;
          margin-bottom: 6px;
          color: #4ade80;
        }
        .success-sub {
          font-size: 13px;
          color: var(--muted);
          font-family: 'JetBrains Mono', monospace;
        }

        .floating-badges {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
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

        @media (max-width: 480px) {
          .card { padding: 32px 24px 28px; border-radius: 22px; }
          .logo-icon { width: 48px; height: 48px; font-size: 20px; }
          .logo-title { font-size: 22px; }
          input { padding: 12px 12px 12px 38px; font-size: 14px; }
        }
      `}</style>

      <div className="aurora">
        <div className="aurora-blob blob-1" />
        <div className="aurora-blob blob-2" />
        <div className="aurora-blob blob-3" />
      </div>
      <div className="grid-overlay" />

      <div className="particles">
        {particles.map((style, i) => (
          <div key={i} className="p" style={style} />
        ))}
      </div>

      <div className="floating-badges">
        {[
          { text: "🚀 New journey", x: "12%", dur: "22s", delay: "0s", rot: "-3deg" },
          { text: "✨ Track habits", x: "72%", dur: "28s", delay: "4s", rot: "2deg" },
          { text: "📊 Get insights", x: "45%", dur: "19s", delay: "9s", rot: "-1deg" },
          { text: "🎯 Set goals", x: "20%", dur: "25s", delay: "2s", rot: "3deg" },
          { text: "💪 Stay strong", x: "85%", dur: "21s", delay: "6s", rot: "-2deg" },
        ].map((b, i) => (
          <div key={i} className="fbadge" style={{
            left: b.x, bottom: "-40px",
            animationDuration: b.dur,
            animationDelay: b.delay,
            "--rot": b.rot,
          } as React.CSSProperties}>{b.text}</div>
        ))}
      </div>

      <div className="page">
        <div className={`card ${mounted ? "visible" : ""} ${success ? "success-state" : ""}`}>

          <div className="logo-wrap">
            <div className="logo-icon">✦</div>
            <div>
              <div className="logo-title">Create Account</div>
              <div className="logo-sub">Join HabitAI today</div>
            </div>
          </div>

          {success ? (
            <div className="success-msg">
              <div className="success-icon">🎉</div>
              <div className="success-title">Account Created!</div>
              <div className="success-sub">Redirecting to login...</div>
            </div>
          ) : (
            <>
              {/* Username */}
              <div className={`field ${focused === "username" ? "is-focused" : ""}`}>
                <label className="field-label">Username</label>
                <div className="input-wrap">
                  <span className="input-icon">◈</span>
                  <input
                    ref={usernameRef}
                    type="text"
                    placeholder="Choose a username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    onFocus={() => setFocused("username")}
                    onBlur={() => setFocused(null)}
                    onKeyDown={handleKeyDown}
                    autoComplete="username"
                    disabled={loading}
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
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocused("password")}
                    onBlur={() => setFocused(null)}
                    onKeyDown={handleKeyDown}
                    autoComplete="new-password"
                    style={{ paddingRight: "42px" }}
                    disabled={loading}
                  />
                  <div className="field-bar" />
                  <button
                    className="eye-btn"
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    tabIndex={-1}
                  >
                    {showPass ? "🙈" : "👁"}
                  </button>
                </div>
                {password.length > 0 && (
                  <>
                    <div className="strength-bar">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div
                          key={i}
                          className={`strength-segment ${passwordStrength >= i ? "active" : ""}`}
                          style={{ "--str-color": getStrengthColor() } as React.CSSProperties}
                        />
                      ))}
                    </div>
                    <div className="strength-label" style={{ color: getStrengthColor() }}>
                      {getStrengthLabel()}
                    </div>
                  </>
                )}
              </div>

              {/* Confirm Password */}
              <div className={`field ${focused === "confirm" ? "is-focused" : ""}`}>
                <label className="field-label">Confirm Password</label>
                <div className="input-wrap">
                  <span className="input-icon">🔐</span>
                  <input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onFocus={() => setFocused("confirm")}
                    onBlur={() => setFocused(null)}
                    onKeyDown={handleKeyDown}
                    autoComplete="new-password"
                    style={{ paddingRight: "42px" }}
                    disabled={loading}
                  />
                  <div className="field-bar" />
                  <button
                    className="eye-btn"
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    tabIndex={-1}
                  >
                    {showConfirm ? "🙈" : "👁"}
                  </button>
                </div>
                {confirmPassword.length > 0 && password !== confirmPassword && (
                  <div style={{ fontSize: "11px", color: "#f87171", marginTop: "6px", fontFamily: "'JetBrains Mono', monospace" }}>
                    Passwords don&apos;t match
                  </div>
                )}
                {confirmPassword.length > 0 && password === confirmPassword && (
                  <div style={{ fontSize: "11px", color: "#4ade80", marginTop: "6px", fontFamily: "'JetBrains Mono', monospace" }}>
                    ✓ Passwords match
                  </div>
                )}
              </div>

              {error && (
                <div className="error-box">
                  <span>⚠</span> {error}
                </div>
              )}

              <button
                className={`btn ${success ? "is-success" : ""}`}
                onClick={handleRegister}
                disabled={loading || success}
              >
                <div className="btn-shimmer" />
                {loading ? (
                  <><span className="spinner" />Creating account...</>
                ) : (
                  "Create Account →"
                )}
              </button>

              {GOOGLE_SIGN_IN_ENABLED && <>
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
          </>}

              <div className="footer">
                Already have an account? <a href="/login">Sign in</a>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
