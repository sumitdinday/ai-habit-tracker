"use client";

import { useState } from "react";
import axios from "axios";

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!text.trim()) {
      setError("Please write something first ⚠️");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      window.location.href = "/login";
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await axios.post(
        "http://127.0.0.1:8001/analyze",
        { text },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setResult(res.data);
      setText("");
    } catch (err: any) {
      console.error(err);

      if (err.response?.status === 401) {
        setError("Session expired. Please login again 🔐");
        localStorage.removeItem("token");
        setTimeout(() => {
          window.location.href = "/login";
        }, 1000);
      } else {
        setError("Server error. Try again ❌");
      }
    } finally {
      setLoading(false);
    }
  };

  const score = result?.data?.score || 0;

  const getScoreColor = () => {
    if (score >= 70) return "#22c55e"; // green
    if (score >= 40) return "#facc15"; // yellow
    return "#ef4444"; // red
  };

  return (
    <div style={container}>
      <div style={{ width: "100%", maxWidth: "600px" }}>
        <h1 style={title}>AI Habit Tracker 🚀</h1>

        {/* INPUT */}
        <div style={card}>
          <textarea
            rows={4}
            placeholder="Write your day... (e.g. studied 3 hours, went gym)"
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={textarea}
          />

          {error && <p style={{ color: "#ef4444" }}>{error}</p>}

          <button onClick={handleSubmit} style={primaryBtn} disabled={loading}>
            {loading ? "Analyzing..." : "Analyze"}
          </button>

          <button
            onClick={() => (window.location.href = "/dashboard")}
            style={secondaryBtn}
          >
            Go to Dashboard 🚀
          </button>
        </div>

        {/* RESULT */}
        {result && (
          <div style={card}>
            <h2>Today's Analysis</h2>

            {/* SCORE */}
            <h3 style={{ marginTop: "15px" }}>🔥 Habit Score</h3>

            <div style={scoreBox}>
              <div
                style={{
                  ...scoreFill,
                  width: `${score}%`,
                  background: getScoreColor(),
                }}
              >
                {score}%
              </div>
            </div>

            {/* DATA */}
            <div style={{ lineHeight: "1.8", marginTop: "15px" }}>
              <p>📚 Study: <b>{result.data.analysis.study ? "Yes" : "No"}</b></p>
              <p>🏋️ Exercise: <b>{result.data.analysis.exercise ? "Yes" : "No"}</b></p>
              <p>😴 Sleep: <b>{result.data.analysis.sleep ? "Yes" : "No"}</b></p>
              <p>⏱ Hours: <b>{result.data.analysis.study_hours}</b></p>
              <p>😊 Sentiment: <b>{result.data.analysis.sentiment}</b></p>
            </div>

            {/* INSIGHTS */}
            <h3 style={{ marginTop: "20px" }}>AI Insights 🤖</h3>

            <div style={insightBox}>
              {result.data.insights?.length > 0 ? (
                result.data.insights.map((i: string, idx: number) => (
                  <div key={idx} style={insightItem}>
                    {i}
                  </div>
                ))
              ) : (
                <p>No insights yet</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* 🎨 STYLES */

const container = {
  minHeight: "100vh",
  background: "#0f172a",
  color: "white",
  padding: "40px",
  display: "flex",
  justifyContent: "center",
};

const title = { fontSize: "32px", marginBottom: "20px" };

const card = {
  background: "#1e293b",
  padding: "20px",
  borderRadius: "12px",
  marginTop: "20px",
};

const textarea = {
  width: "100%",
  padding: "12px",
  borderRadius: "8px",
  background: "#0f172a",
  color: "white",
  border: "none",
};

const primaryBtn = {
  marginTop: "15px",
  width: "100%",
  padding: "12px",
  background: "#3b82f6",
  color: "white",
  border: "none",
  borderRadius: "8px",
  cursor: "pointer",
};

const secondaryBtn = {
  marginTop: "10px",
  width: "100%",
  padding: "10px",
  background: "#4f46e5",
  color: "white",
  border: "none",
  borderRadius: "8px",
  cursor: "pointer",
};

/* 🔥 SCORE BAR */
const scoreBox = {
  width: "100%",
  height: "30px",
  background: "#334155",
  borderRadius: "20px",
  overflow: "hidden",
  marginTop: "10px",
};

const scoreFill = {
  height: "100%",
  textAlign: "center" as const,
  color: "black",
  fontWeight: "bold",
};

/* 🤖 INSIGHTS */
const insightBox = {
  marginTop: "10px",
  display: "flex",
  flexDirection: "column" as const,
  gap: "10px",
};

const insightItem = {
  background: "#0f172a",
  padding: "10px",
  borderRadius: "8px",
  borderLeft: "4px solid #22c55e",
};