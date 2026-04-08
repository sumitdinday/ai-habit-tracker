/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

ChartJS.register(BarElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

// Animated counter hook
function useCounter(target: number, duration = 1200) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!target) return;
    const start = Date.now();
    const step = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration]);
  return count;
}

// Stat card
function StatCard({ title, value, icon, accent, delay = 0, trend = 0 }: { title: string, value: string | number, icon: React.ReactNode, accent: string, delay?: number, trend?: number }) {
  const num = typeof value === "number" ? value : parseFloat(value) || 0;
  const animated = useCounter(num);
  const display = typeof value === "string" && isNaN(parseFloat(value)) ? value : animated;

  return (
    <div className="stat-card" style={{ animationDelay: `${delay}s` }}>
      <div className="stat-icon" style={{ color: accent }}>{icon}</div>
      <div className="stat-body">
        <div className="stat-row-top">
          <div className="stat-value">{display}</div>
          {trend !== 0 && (
            <div className={`trend-tag ${trend > 0 ? "up" : "down"}`}>
              {trend > 0 ? "↑" : "↓"} {Math.abs(trend)}%
            </div>
          )}
        </div>
        <div className="stat-label">{title}</div>
      </div>
      <div className="stat-glow" style={{ background: accent }} />
    </div>
  );
}

// Streak flame
function StreakFlame({ streak }: { streak: number }) {
  const count = useCounter(streak);
  return (
    <div className="streak-card">
      <div className="streak-bg" />
      <div className="streak-content">
        <div className="streak-flame">🔥</div>
        <div className="streak-num">{count}</div>
        <div className="streak-txt">day streak</div>
        <div className="streak-sub">
          {streak >= 7 ? "Unstoppable! 💪" : streak >= 3 ? "Building momentum" : "Keep going!"}
        </div>
      </div>
    </div>
  );
}

// Heatmap calendar (last 12 weeks)
function HeatmapCalendar({ data }: { data: any[] }) {
  const today = new Date();
  const weeks: { date: Date; count: number; score: number }[][] = [];

  // Build 12 weeks of data
  for (let w = 11; w >= 0; w--) {
    const week: { date: Date; count: number; score: number }[] = [];
    for (let d = 0; d < 7; d++) {
      const dayOffset = w * 7 + (6 - d);
      const date = new Date(today);
      date.setDate(today.getDate() - dayOffset);
      const dateStr = date.toISOString().split("T")[0];

      const entries = data?.filter((e: any) => e.date === dateStr) || [];
      const count = entries.length;
      const avgScore = count > 0 ? entries.reduce((acc: number, e: any) => acc + (e.score || 0), 0) / count : 0;

      week.push({ date, count, score: avgScore });
    }
    weeks.push(week);
  }

  const getColor = (score: number, count: number) => {
    if (count === 0) return "rgba(255,255,255,0.08)";
    if (score >= 70) return "rgba(74,222,128,0.7)";
    if (score >= 40) return "rgba(250,204,21,0.6)";
    if (score > 0) return "rgba(251,146,60,0.5)";
    return "rgba(99,102,241,0.3)";
  };

  return (
    <div className="heatmap-container">
      <div className="heatmap-grid">
        {weeks.map((week, wi) => (
          <div key={wi} className="heatmap-col">
            {week.map((day, di) => (
              <div
                key={di}
                className="heatmap-cell"
                style={{ background: getColor(day.score, day.count) }}
                title={`${day.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}: ${day.count} entries, avg score ${Math.round(day.score)}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="heatmap-legend">
        <span className="heatmap-legend-label">Less</span>
        <div className="heatmap-cell-sm" style={{ background: "rgba(255,255,255,0.03)" }} />
        <div className="heatmap-cell-sm" style={{ background: "rgba(251,146,60,0.5)" }} />
        <div className="heatmap-cell-sm" style={{ background: "rgba(250,204,21,0.6)" }} />
        <div className="heatmap-cell-sm" style={{ background: "rgba(74,222,128,0.7)" }} />
        <span className="heatmap-legend-label">More</span>
      </div>
    </div>
  );
}

const chartBaseOptions = {
  responsive: true,
  maintainAspectRatio: true,
  plugins: {
    legend: { labels: { color: "rgba(226,232,240,0.7)", font: { family: "Syne", size: 12 } } },
    tooltip: {
      backgroundColor: "rgba(15,24,40,0.95)", borderColor: "rgba(255,255,255,0.08)", borderWidth: 1,
      titleColor: "#e2e8f0", bodyColor: "rgba(226,232,240,0.7)", padding: 12, cornerRadius: 10,
    },
  },
  scales: {
    x: {
      ticks: { color: "rgba(226,232,240,0.8)", font: { family: "JetBrains Mono", size: 11 }, maxRotation: 0, minRotation: 0 },
      grid: { color: "rgba(255,255,255,0.06)" }, border: { color: "transparent" },
    },
    y: {
      ticks: { color: "rgba(226,232,240,0.8)", font: { family: "JetBrains Mono", size: 11 } },
      grid: { color: "rgba(255,255,255,0.06)" }, border: { color: "transparent" }, beginAtZero: true,
    },
  },
};

export default function Dashboard() {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "weekly" | "history">("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editMood, setEditMood] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const fetchData = () => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }

    axios.get("http://127.0.0.1:8001/dashboard", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        setData(res.data);
        setLoading(false);
        setTimeout(() => setMounted(true), 50);
      })
      .catch((err) => {
        if (err.response?.status === 401) {
          localStorage.removeItem("token");
          window.location.href = "/login";
        } else {
          setError("Failed to load dashboard. Is the server running?");
          setLoading(false);
        }
      });
  };

  useEffect(() => { fetchData(); }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const handleDelete = async (entryId: string) => {
    if (!confirm("Delete this entry?")) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    setDeletingId(entryId);
    try {
      await axios.delete(`http://127.0.0.1:8001/entry/${entryId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchData();
    } catch {
      alert("Failed to delete entry");
    }
    setDeletingId(null);
  };

  const handleEditStart = (entry: any) => {
    setEditingId(entry._id);
    setEditText(entry.text || "");
    setEditMood(entry.mood || "");
  };

  const handleEditSave = async () => {
    if (!editText.trim() || !editingId) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    setEditLoading(true);
    try {
      await axios.put(`http://127.0.0.1:8001/entry/${editingId}`, { text: editText, mood: editMood }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setEditingId(null);
      fetchData();
    } catch {
      alert("Failed to update entry");
    }
    setEditLoading(false);
  };

  if (loading) return (
    <>
      <style>{globalStyles}</style>
      <div className="center-screen">
        <div className="loader-ring" />
        <p className="loader-txt">Loading dashboard...</p>
      </div>
    </>
  );

  if (error) return (
    <>
      <style>{globalStyles}</style>
      <div className="center-screen">
        <div style={{ textAlign: "center", padding: "24px" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>😵</div>
          <p style={{ color: "#f87171", fontSize: "16px", marginBottom: "8px" }}>{error}</p>
          <p style={{ color: "rgba(226,232,240,0.45)", fontSize: "13px", fontFamily: "'Syne', sans-serif" }}>
            Make sure the backend is running on port 8001
          </p>
          <button
            style={{
              marginTop: "20px", padding: "10px 24px", borderRadius: "10px",
              background: "linear-gradient(135deg, #6366f1, #818cf8)", color: "white",
              border: "none", fontFamily: "'Syne', sans-serif", fontWeight: 700, cursor: "pointer", fontSize: "14px"
            }}
            onClick={() => window.location.reload()}
          >Retry</button>
        </div>
      </div>
    </>
  );

  // Summary chart — now includes all 5 habit categories
  const summaryChart = {
    labels: ["Study", "Exercise", "Sleep", "Water", "Meditation"],
    datasets: [{
      label: "Days",
      data: [
        data?.summary?.study_days || 0,
        data?.summary?.exercise_days || 0,
        data?.summary?.sleep_days || 0,
        data?.summary?.water_days || 0,
        data?.summary?.meditation_days || 0,
      ],
      backgroundColor: [
        "rgba(99,102,241,0.8)",
        "rgba(74,222,128,0.8)",
        "rgba(167,139,250,0.8)",
        "rgba(56,189,248,0.8)",
        "rgba(251,146,60,0.8)",
      ],
      borderRadius: 8, borderSkipped: false,
    }],
  };

  // Weekly average score chart (Line)
  const weeklyAvg = data?.weekly_avg || [];
  const weeklyScoreChart = {
    labels: weeklyAvg.map((d: any) => d.label),
    datasets: [{
      label: "Avg Score",
      data: weeklyAvg.map((d: any) => d.avg_score),
      borderColor: "#6366f1",
      backgroundColor: "rgba(99,102,241,0.1)",
      fill: true,
      tension: 0.4,
      pointBackgroundColor: weeklyAvg.map((d: any) =>
        d.avg_score >= 70 ? "#4ade80" : d.avg_score >= 40 ? "#facc15" : d.avg_score > 0 ? "#f87171" : "rgba(255,255,255,0.2)"
      ),
      pointBorderColor: "transparent",
      pointRadius: 6,
      pointHoverRadius: 8,
    }],
  };

  const weeklyScoreOptions = {
    ...chartBaseOptions,
    scales: {
      ...chartBaseOptions.scales,
      y: { ...chartBaseOptions.scales.y, max: 100 },
    },
  };

  // Weekly activity chart
  const weeklyActivityChart = {
    labels: weeklyAvg.map((d: any) => d.label),
    datasets: [{
      label: "Entries",
      data: weeklyAvg.map((d: any) => d.entries),
      backgroundColor: "rgba(56,189,248,0.7)",
      borderRadius: 6, borderSkipped: false,
    }],
  };

  // Insights — richer and more personalized
  const study = data?.summary?.study_days || 0;
  const exercise = data?.summary?.exercise_days || 0;
  const sleepD = data?.summary?.sleep_days || 0;
  const waterD = data?.summary?.water_days || 0;
  const streak = data?.streak || 0;
  const avgSc = data?.summary?.avg_score ? Math.round(Number(data.summary.avg_score)) : 0;
  const insights = [
    study >= 5 ? { text: `📚 ${study} study days — outstanding consistency! You're building real expertise.`, icon: "🔥", color: "#facc15" }
      : study >= 2 ? { text: `📖 ${study} study days so far. Push for daily study to accelerate growth.`, icon: "📚", color: "#60a5fa" }
        : { text: "📖 Low study activity. Try 25-min Pomodoro sessions daily.", icon: "⚠️", color: "#f87171" },
    exercise >= 5 ? { text: `💪 ${exercise} exercise days — your dedication is paying off!`, icon: "💪", color: "#4ade80" }
      : exercise > 0 ? { text: `🏃 ${exercise} exercise days. Aim for 4-5 days/week for best results.`, icon: "🏃", color: "#fb923c" }
        : { text: "🏃 No exercise logged. A 15-min walk reduces stress by 40%!", icon: "🚨", color: "#f87171" },
    sleepD >= 3 ? { text: `😴 Sleep tracked ${sleepD} times — great awareness of rest quality!`, icon: "😴", color: "#a78bfa" }
      : { text: "🌙 Track sleep more. 7-9 hours boosts memory retention by 40%.", icon: "🌙", color: "#94a3b8" },
    waterD >= 3 ? { text: `💧 Hydration logged ${waterD} times — staying hydrated boosts focus!`, icon: "💧", color: "#38bdf8" }
      : { text: "💧 Log water intake. Dehydration reduces cognitive performance by 25%.", icon: "💧", color: "#94a3b8" },
    streak >= 5 ? { text: `🔥 ${streak}-day streak — that's incredible discipline!`, icon: "🔥", color: "#facc15" }
      : streak >= 2 ? { text: `⚡ ${streak}-day streak — momentum is building!`, icon: "⚡", color: "#a78bfa" }
        : { text: "📈 No active streak. Start today and build momentum!", icon: "📉", color: "#94a3b8" },
    avgSc >= 70 ? { text: `⭐ Avg score ${avgSc}% — you're excelling across all habits!`, icon: "⭐", color: "#facc15" }
      : avgSc > 0 ? { text: `📊 Avg score ${avgSc}%. Log all 5 categories to push above 70%.`, icon: "📊", color: "#60a5fa" }
        : { text: "📊 Start logging habits to see your personalized score trends!", icon: "✨", color: "#94a3b8" },
  ];

  const stats = [
    { title: "Total Entries", value: data?.summary?.total_entries ?? 0, icon: "📝", accent: "#6366f1", trend: data?.trends?.total_entries || 0 },
    { title: "Study Days", value: data?.summary?.study_days ?? 0, icon: "📚", accent: "#38bdf8", trend: data?.trends?.study_days || 0 },
    { title: "Exercise", value: data?.summary?.exercise_days ?? 0, icon: "🏋️", accent: "#4ade80", trend: data?.trends?.exercise_days || 0 },
    { title: "Sleep", value: data?.summary?.sleep_days ?? 0, icon: "😴", accent: "#a78bfa", trend: data?.trends?.sleep_days || 0 },
    { title: "Water", value: data?.summary?.water_days ?? 0, icon: "💧", accent: "#22d3ee", trend: data?.trends?.water_days || 0 },
    { title: "Meditation", value: data?.summary?.meditation_days ?? 0, icon: "🧘", accent: "#fb923c", trend: data?.trends?.meditation_days || 0 },
    { title: "Avg Score", value: avgSc, icon: "⭐", accent: "#facc15", trend: data?.trends?.avg_score || 0 },
    { title: "Positivity", value: `${data?.summary?.avg_sentiment ?? 0}%`, icon: "😊", accent: "#f472b6" },
  ];

  return (
    <>
      <style>{globalStyles}</style>
      <div className="aurora" />

      <div className={`dashboard ${mounted ? "mounted" : ""}`}>
        {/* Mobile Header */}
        <div className="mobile-header">
          <div className="mobile-header-left">
            <div className="logo-icon">✦</div>
            <span className="logo-txt">HabitAI</span>
          </div>
          <button className="hamburger-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
            <span className={`hamburger-line ${mobileMenuOpen ? "open" : ""}`} />
            <span className={`hamburger-line ${mobileMenuOpen ? "open" : ""}`} />
            <span className={`hamburger-line ${mobileMenuOpen ? "open" : ""}`} />
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <div className="mobile-overlay" onClick={() => setMobileMenuOpen(false)}>
            <div className="mobile-menu" onClick={(e) => e.stopPropagation()}>
              <nav className="mobile-nav">
                {[
                  { key: "overview", icon: "◈", label: "Overview" },
                  { key: "weekly", icon: "◉", label: "Weekly" },
                  { key: "history", icon: "◎", label: "History" },
                ].map((item) => (
                  <button key={item.key} className={`nav-item ${activeTab === item.key ? "active" : ""}`}
                    onClick={() => { setActiveTab(item.key as any); setMobileMenuOpen(false); }}>
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-label">{item.label}</span>
                  </button>
                ))}
              </nav>
              <div className="mobile-menu-bottom">
                <button className="nav-item" onClick={() => { window.location.href = "/"; }}>
                  <span className="nav-icon">+</span><span className="nav-label">New Entry</span>
                </button>
                <button className="logout-btn" onClick={handleLogout}><span>→</span> Logout</button>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-logo">
            <div className="logo-icon">✦</div>
            <span className="logo-txt">HabitAI</span>
          </div>

          {/* User Gamification Stats */}
          <div className="user-profile-section">
            <div className="profile-header">
              <div className="profile-avatar"><span>{data?.gamification?.level || 1}</span></div>
              <div className="profile-info">
                <div className="username">@{data?.username || "Habiteers"}</div>
                <div className="level-label">Level {data?.gamification?.level || 1} Elite</div>
              </div>
            </div>
            <div className="xp-bar-container">
              <div className="xp-text">
                <span>{data?.gamification?.xp || 0} XP</span>
                <span>{data?.gamification?.xp_needed || 100} XP</span>
              </div>
              <div className="xp-bar-bg">
                <div className="xp-bar-fill" style={{ width: `${((data?.gamification?.xp || 0) / (data?.gamification?.xp_needed || 100)) * 100}%` }}></div>
              </div>
            </div>

            {data?.gamification?.goals && data.gamification.goals.length > 0 && (
              <div className="goals-display">
                <div className="goal-label">🎯 Goal</div>
                <div className="goal-text">{data.gamification.goals[0]}</div>
              </div>
            )}
          </div>

          <nav className="sidebar-nav">
            {[
              { key: "overview", icon: "◈", label: "Overview" },
              { key: "weekly", icon: "◉", label: "Weekly" },
              { key: "history", icon: "◎", label: "History" },
            ].map((item) => (
              <button key={item.key} className={`nav-item ${activeTab === item.key ? "active" : ""}`}
                onClick={() => setActiveTab(item.key as any)}>
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button className="nav-item" style={{ marginBottom: '8px' }} onClick={() => window.location.href = "/"}>
              <span className="nav-icon">+</span><span className="nav-label">New Entry</span>
            </button>
            <button className="logout-btn" onClick={handleLogout}><span>→</span> Logout</button>
          </div>
        </aside>

        {/* Main */}
        <main className="main">
          <div className="topbar">
            <div>
              <h1 className="page-title">
                {activeTab === "overview" && "Overview"}
                {activeTab === "weekly" && "Weekly Progress"}
                {activeTab === "history" && "History"}
              </h1>
              <p className="page-date">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
            </div>
            <div className="avatar"><span>U</span></div>
          </div>

          {/* Mobile Tabs */}
          <div className="mobile-tabs">
            {[
              { key: "overview", label: "Overview" },
              { key: "weekly", label: "Weekly" },
              { key: "history", label: "History" },
            ].map((item) => (
              <button key={item.key} className={`mobile-tab ${activeTab === item.key ? "active" : ""}`}
                onClick={() => setActiveTab(item.key as any)}>
                {item.label}
              </button>
            ))}
          </div>

          {/* Overview Tab */}
          {activeTab === "overview" && (
            <div className="tab-content">

              {/* ⚠️ RISK ALERTS */}
              {data?.risk_alerts && data.risk_alerts.length > 0 && (
                <div className="risk-alerts-container">
                  {data.risk_alerts.map((alert: string, i: number) => (
                    <div key={i} className="risk-alert">
                      {alert}
                    </div>
                  ))}
                </div>
              )}

              {/* 🎯 TODAY'S FOCUS */}
              {data?.today_focus && data.today_focus.length > 0 && (
                <div className="focus-card">
                  <div className="focus-card-header">
                    <span className="fc-title">Today&apos;s Focus</span>
                    <span className="fc-badge">Generated from trends</span>
                  </div>
                  <ul className="fc-list">
                    {data.today_focus.map((task: string, i: number) => (
                      <li key={i} className="fc-item">
                        <span className="fc-bullet"></span>
                        {task}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Weekly AI Summary & Consistency */}
              <div className="two-col-summary">
                <div className="consistency-box">
                  <div className="const-ring-wrapper">
                    <svg viewBox="0 0 36 36" className="const-circular-chart">
                      <path className="const-circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                      <path className="const-circle" strokeDasharray={`${data?.consistency_score || 0}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <div className="const-score">{data?.consistency_score || 0}<span className="const-pct">%</span></div>
                  </div>
                  <div className="const-label">Consistency Score</div>
                </div>

                {data?.weekly_report && (
                  <div className="ai-report-banner">
                    <div className="ai-report-icon">🧠</div>
                    <div className="ai-report-content">
                      <div className="ai-report-title">Weekly AI Summary</div>
                      <div className="ai-report-text">{data.weekly_report}</div>
                      
                      {data?.time_insights && (
                        <div className="time-insight-badge">
                          <span className="ti-icon">⏱</span> {data.time_insights.best_hours_msg}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="stats-row">
                {stats.map((s, i) => (
                  <StatCard key={i} {...s} delay={i * 0.06} />
                ))}
                <StreakFlame streak={streak} />
              </div>

              {/* Heatmap */}
              <div className="panel" style={{ marginBottom: "20px" }}>
                <div className="panel-header">
                  <span className="panel-title">Activity Heatmap</span>
                  <span className="panel-badge">Last 12 weeks</span>
                </div>
                <HeatmapCalendar data={data?.data || []} />
              </div>

              <div className="two-col">
                <div className="panel">
                  <div className="panel-header">
                    <span className="panel-title">Habit Health</span>
                    <span className="panel-badge">Last 14 Days</span>
                  </div>
                  <div className="health-list">
                    {Object.entries(data?.habit_health || {}).map(([key, h]: [string, any], i) => (
                      <div key={key} className="health-item" style={{ animationDelay: `${0.3 + i * 0.1}s` }}>
                        <div className="health-info">
                          <span className="h-icon">{key === "study" ? "📚" : key === "exercise" ? "🏋️" : "😴"}</span>
                          <span className="h-name">{key.charAt(0).toUpperCase() + key.slice(1)}</span>
                          <span className={`h-status ${h.status.toLowerCase()}`}>
                            {h.status === "Strong" ? "✅" : h.status === "Inconsistent" ? "⚠️" : "🚨"} {h.status}
                          </span>
                        </div>
                        <div className="h-bar-bg">
                          <div className={`h-bar-fill ${h.status.toLowerCase()}`} style={{ width: `${h.pct}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-header">
                    <span className="panel-title">Habit Impact</span>
                    <span className="panel-badge">Correlation</span>
                  </div>
                  <div className="impact-card">
                    <div className="impact-box positive">
                      <div className="impact-icon">🏋️</div>
                      <div className="impact-content">
                        <div className="impact-desc">Exercise Impact</div>
                        <div className="impact-stat">+{data?.trends?.impact || 0} pts on average score</div>
                      </div>
                    </div>
                    <div className="badges-sec">
                      <div className="badges-title">Achievements ({data?.gamification?.badges?.length || 0})</div>
                      <div className="badges-list">
                        {(data?.gamification?.badges || []).map((b: string, i: number) => (
                          <div key={i} className="badge-item" title={b}>{b === "Early Bird" ? "🌅" : b === "First Step" ? "👣" : "🏆"}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="panel" style={{ marginBottom: "20px" }}>
                <div className="panel-header">
                  <span className="panel-title">AI Insights & Analytics</span>
                  <span className="panel-badge">🤖 Live</span>
                </div>
                <div className="insights-list">
                  {insights.map((ins, i) => (
                    <div key={i} className="insight-row" style={{ animationDelay: `${0.3 + i * 0.1}s`, borderLeftColor: ins.color }}>
                      <span className="insight-icon">{ins.icon}</span>
                      <span className="insight-text">{ins.text}</span>
                    </div>
                  ))}
                  
                  {data?.time_insights && (
                    <div className="insight-row" style={{ animationDelay: `0.6s`, borderLeftColor: '#38bdf8' }}>
                      <span className="insight-icon">⌚</span>
                      <span className="insight-text">{data.time_insights.best_hours_msg}. Time your hardest habits accordingly.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="perf-banner">
                <div className="perf-icon">{streak > 5 ? "🔥" : streak > 2 ? "⚡" : "📈"}</div>
                <div>
                  <div className="perf-title">
                    {streak > 5 ? "You're on fire! Incredible consistency." : streak > 2 ? "Good progress — keep building." : "Build your streak starting today."}
                  </div>
                  <div className="perf-sub">Based on your last {data?.data?.length || 0} entries. Log 3 habits today to guarantee your recovery if you fall behind!</div>
                </div>
              </div>
            </div>
          )}

          {/* Weekly Tab */}
          {activeTab === "weekly" && (
            <div className="tab-content">
              <div className="two-col">
                <div className="panel">
                  <div className="panel-header">
                    <span className="panel-title">Weekly Average Score</span>
                    <span className="panel-badge">Last 7 days</span>
                  </div>
                  <Line data={weeklyScoreChart} options={weeklyScoreOptions as any} />
                </div>
                <div className="panel">
                  <div className="panel-header">
                    <span className="panel-title">Daily Entries</span>
                    <span className="panel-badge">Activity</span>
                  </div>
                  <Bar data={weeklyActivityChart} options={chartBaseOptions as any} />
                </div>
              </div>

              {/* Weekly Summary Cards */}
              <div className="weekly-summary-row">
                {weeklyAvg.map((day: any, i: number) => (
                  <div key={i} className={`weekly-day-card ${day.entries > 0 ? "has-data" : ""}`}>
                    <div className="weekly-day-label">{day.label}</div>
                    <div className="weekly-day-score" style={{
                      color: day.avg_score >= 70 ? "#4ade80" : day.avg_score >= 40 ? "#facc15" : day.avg_score > 0 ? "#f87171" : "var(--muted)",
                    }}>
                      {day.entries > 0 ? day.avg_score : "—"}
                    </div>
                    <div className="weekly-day-entries">{day.entries} {day.entries === 1 ? "entry" : "entries"}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* History Tab */}
          {activeTab === "history" && (
            <div className="tab-content">
              <div className="history-list">
                {data?.data?.length > 0 ? [...(data?.data || [])].reverse().map((item: Record<string, any>, i: number) => {
                  const score = item.score || 0;
                  const scoreColor = score >= 70 ? "#4ade80" : score >= 40 ? "#facc15" : "#f87171";
                  return (
                    <div key={i}>
                      <div className="history-item" style={{ animationDelay: `${i * 0.04}s` }}>
                        <div className="history-left">
                          <div className="history-date-row">
                            <span className="history-date">{item.date}</span>
                            <span className="history-time">{item.time || ""}</span>
                            {item.mood && <span className="history-mood">{
                              item.mood === "great" ? "😊" : item.mood === "good" ? "🙂" : item.mood === "okay" ? "😐" : item.mood === "low" ? "😔" : item.mood === "stressed" ? "😤" : ""
                            }</span>}
                          </div>
                          <p className="history-text">{item.text || "—"}</p>
                          <div className="history-tags">
                            {item.analysis?.study && <span className="tag tag-blue">📚 Study</span>}
                            {item.analysis?.exercise && <span className="tag tag-green">🏋️ Exercise</span>}
                            {item.analysis?.sleep && <span className="tag tag-purple">😴 Sleep</span>}
                            {item.analysis?.water && <span className="tag tag-cyan">💧 Water</span>}
                            {item.analysis?.meditation && <span className="tag tag-pink">🧘 Meditate</span>}
                          </div>
                        </div>
                        <div className="history-right">
                          <div className="history-score" style={{ color: scoreColor, borderColor: scoreColor + "40" }}>
                            {score}
                          </div>
                          <div className="history-score-label">score</div>
                          <div className="history-actions">
                            <button
                              className="edit-btn"
                              onClick={() => handleEditStart(item)}
                              title="Edit entry"
                            >✎</button>
                            <button
                              className="delete-btn"
                              onClick={() => handleDelete(item._id)}
                              disabled={deletingId === item._id}
                              title="Delete entry"
                            >
                              {deletingId === item._id ? "..." : "✕"}
                            </button>
                          </div>
                        </div>
                      </div>
                      {editingId === item._id && (
                        <div className="edit-inline">
                          <textarea
                            className="edit-textarea"
                            value={editText}
                            onChange={e => setEditText(e.target.value)}
                            rows={3}
                          />
                          <div className="edit-actions">
                            <button className="edit-save" onClick={handleEditSave} disabled={editLoading}>
                              {editLoading ? "Saving..." : "Save ✓"}
                            </button>
                            <button className="edit-cancel" onClick={() => setEditingId(null)}>Cancel</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }) : (
                  <div className="empty-state">
                    <div className="empty-icon">📭</div>
                    <p>No entries yet. Go analyze your first day!</p>
                    <button className="btn-primary-sm" onClick={() => window.location.href = "/"}>Add Entry →</button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        <button className="bnav-btn" onClick={() => window.location.href = "/"}>
          <span className="bnav-icon">＋</span>Track
        </button>
        <button className="bnav-btn active" onClick={() => window.location.href = "/dashboard"}>
          <span className="bnav-icon">📊</span>Insights
        </button>
        <button className="bnav-btn" onClick={() => { localStorage.removeItem("token"); window.location.href = "/login"; }}>
          <span className="bnav-icon">→</span>Logout
        </button>
      </nav>
    </>
  );
}

const globalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@300;400;500&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #050810; --surface: rgba(255,255,255,0.04); --surface-hover: rgba(255,255,255,0.07);
    --border: rgba(255,255,255,0.07); --text: #e2e8f0; --muted: rgba(226,232,240,0.45);
    --accent: #6366f1; --accent-glow: rgba(99,102,241,0.3); --sidebar-w: 220px;
  }
  body { background: var(--bg); color: var(--text); font-family: 'Syne', sans-serif; overflow-x: hidden; }

  .aurora { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
  .aurora::before { content: ''; position: absolute; top: -30%; left: -10%; width: 55%; height: 55%; background: radial-gradient(ellipse, rgba(99,102,241,0.1) 0%, transparent 70%); animation: af1 14s ease-in-out infinite alternate; }
  .aurora::after { content: ''; position: absolute; bottom: -15%; right: -5%; width: 45%; height: 45%; background: radial-gradient(ellipse, rgba(139,92,246,0.08) 0%, transparent 70%); animation: af2 18s ease-in-out infinite alternate; }
  @keyframes af1 { from { transform: translate(0,0); } to { transform: translate(4%,6%); } }
  @keyframes af2 { from { transform: translate(0,0); } to { transform: translate(-4%,-4%); } }

  .dashboard { display: flex; min-height: 100vh; position: relative; z-index: 1; opacity: 0; transition: opacity 0.5s ease; }
  .dashboard.mounted { opacity: 1; }

  /* Mobile Header */
  .mobile-header { display: none; position: fixed; top: 0; left: 0; right: 0; z-index: 100; padding: 14px 20px; background: rgba(5,8,16,0.85); backdrop-filter: blur(20px); border-bottom: 1px solid var(--border); align-items: center; justify-content: space-between; }
  .mobile-header-left { display: flex; align-items: center; gap: 10px; }
  .hamburger-btn { background: none; border: none; cursor: pointer; display: flex; flex-direction: column; gap: 5px; padding: 8px; border-radius: 8px; transition: background 0.2s; }
  .hamburger-btn:hover { background: var(--surface-hover); }
  .hamburger-line { display: block; width: 22px; height: 2px; background: var(--text); border-radius: 2px; transition: transform 0.3s, opacity 0.3s; }
  .hamburger-line.open:nth-child(1) { transform: translateY(7px) rotate(45deg); }
  .hamburger-line.open:nth-child(2) { opacity: 0; }
  .hamburger-line.open:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

  .mobile-overlay { display: none; position: fixed; inset: 0; z-index: 99; background: rgba(0,0,0,0.5); backdrop-filter: blur(4px); animation: fadeIn 0.2s ease; }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  .mobile-menu { position: absolute; top: 60px; right: 12px; width: 220px; background: rgba(15,20,35,0.95); border: 1px solid var(--border); border-radius: 16px; padding: 12px; backdrop-filter: blur(20px); animation: slideDown 0.25s ease; box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
  @keyframes slideDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
  .mobile-tabs { display: none; background: var(--bg); border-bottom: 1px solid var(--border); overflow-x: auto; position: fixed; top: 60px; left: 0; right: 0; z-index: 100; padding: 0 16px; scrollbar-width: none; }
  .mobile-tabs::-webkit-scrollbar { display: none; }
  .mobile-tab { white-space: nowrap; padding: 16px; border: none; background: transparent; color: var(--muted); font-size: 14px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent; font-family: 'Syne', sans-serif; transition: all 0.2s; }
  .mobile-tab.active { color: white; border-bottom-color: #818cf8; }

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

  /* Sidebar */
  .sidebar { width: var(--sidebar-w); background: rgba(255,255,255,0.025); border-right: 1px solid var(--border); display: flex; flex-direction: column; padding: 28px 16px; position: sticky; top: 0; height: 100vh; backdrop-filter: blur(20px); flex-shrink: 0; }
  .sidebar-logo { display: flex; align-items: center; gap: 10px; padding: 0 8px; margin-bottom: 24px; }
  .logo-icon { width: 32px; height: 32px; background: linear-gradient(135deg, #6366f1, #818cf8); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 14px; box-shadow: 0 4px 12px rgba(99,102,241,0.35); flex-shrink: 0; }
  .logo-txt { font-size: 16px; font-weight: 800; letter-spacing: -0.02em; }
  
  .user-profile-section { padding: 16px; background: rgba(255,255,255,0.03); border-radius: 16px; border: 1px solid var(--border); margin-bottom: 24px; }
  .profile-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
  .profile-avatar { width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #a78bfa); display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; }
  .profile-info .username { font-size: 13px; font-weight: 700; color: white; }
  .profile-info .level-label { font-size: 10px; color: var(--muted); margin-top: 1px; }
  .xp-bar-container { width: 100%; }
  .xp-text { display: flex; justify-content: space-between; font-size: 9px; color: var(--muted); font-weight: 700; margin-bottom: 4px; text-transform: uppercase; }
  .xp-bar-bg { height: 6px; background: rgba(255,255,255,0.05); border-radius: 100px; overflow: hidden; }
  .xp-bar-fill { height: 100%; background: linear-gradient(90deg, #6366f1, #a78bfa); border-radius: 100px; transition: width 1s ease; }
  
  .goals-display { border-top: 1px solid var(--border); padding-top: 16px; margin-top: 16px; }
  .goal-label { font-size: 10px; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 4px; }
  .goal-text { font-size: 13px; font-weight: 600; color: white; line-height: 1.4; }

  .sidebar-nav { flex: 1; display: flex; flex-direction: column; gap: 4px; }
  .stat-row-top { display: flex; align-items: center; gap: 8px; justify-content: space-between; width: 100%; }
  .trend-tag { font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 100px; background: rgba(74,222,128,0.1); color: #4ade80; }
  .trend-tag.down { background: rgba(248,113,113,0.1); color: #f87171; }

  .impact-card { display: flex; flex-direction: column; gap: 12px; }
  .impact-box.positive { background: rgba(74,222,128,0.1); border: 1px solid rgba(74,222,128,0.2); }
  
  .health-list { display: flex; flex-direction: column; gap: 16px; }
  .health-item { display: flex; flex-direction: column; gap: 8px; animation: fadeSlideUp 0.4s ease both; }
  .health-info { display: flex; align-items: center; gap: 10px; }
  .h-icon { font-size: 16px; }
  .h-name { font-size: 14px; font-weight: 600; flex: 1; }
  .h-status { font-size: 11px; padding: 2px 8px; border-radius: 100px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
  .h-status.strong { background: rgba(74,222,128,0.15); color: #4ade80; }
  .h-status.inconsistent { background: rgba(250,204,21,0.15); color: #facc15; }
  .h-status.weak { background: rgba(248,113,113,0.15); color: #f87171; }
  .h-bar-bg { width: 100%; height: 6px; background: rgba(255,255,255,0.05); border-radius: 100px; overflow: hidden; }
  .h-bar-fill { height: 100%; border-radius: 100px; transition: width 1s ease; }
  .h-bar-fill.strong { background: #4ade80; }
  .h-bar-fill.inconsistent { background: #facc15; }
  .h-bar-fill.weak { background: #f87171; }

  .badges-sec { margin-top: 10px; padding-top: 16px; border-top: 1px solid var(--border); }
  .badges-title { font-size: 12px; color: white; font-weight: 700; margin-bottom: 10px; }
  .badges-list { display: flex; gap: 8px; flex-wrap: wrap; }
  .badge-item { width: 36px; height: 36px; border-radius: 10px; background: rgba(255,255,255,0.04); display: flex; align-items: center; justify-content: center; font-size: 18px; border: 1px solid var(--border); transition: transform 0.2s; cursor: pointer; }
  .badge-item:hover { transform: scale(1.1) rotate(5deg); border-color: rgba(99,102,241,0.5); }

  .nav-item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; background: transparent; border: none; color: var(--muted); font-family: 'Syne', sans-serif; font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.2s; text-align: left; width: 100%; }
  .nav-item:hover { background: var(--surface-hover); color: var(--text); }
  .nav-item.active { background: rgba(99,102,241,0.15); color: white; border: 1px solid rgba(99,102,241,0.25); }
  .nav-icon { font-size: 16px; width: 20px; text-align: center; opacity: 0.8; }
  .sidebar-bottom { display: flex; flex-direction: column; gap: 4px; padding-top: 16px; border-top: 1px solid var(--border); margin-top: auto; }
  .logout-btn { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 12px; border-radius: 10px; background: rgba(248,113,113,0.08); border: 1px solid rgba(248,113,113,0.2); color: #fca5a5; font-family: 'Syne', sans-serif; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s; width: 100%; border: none; }
  .logout-btn:hover { background: rgba(248,113,113,0.15); }

  .main { flex: 1; padding: 32px 40px 60px; overflow-y: auto; min-height: 100vh; min-width: 0; }
  .topbar { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 36px; animation: fadeDown 0.5s ease both; }
  @keyframes fadeDown { from { opacity:0; transform:translateY(-10px); } to { opacity:1; transform:translateY(0); } }
  .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; }
  .page-date { font-size: 13px; color: var(--muted); margin-top: 3px; font-family: 'Syne', sans-serif; }
  .avatar { width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #a78bfa); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 15px; box-shadow: 0 4px 12px rgba(99,102,241,0.3); flex-shrink: 0; }

  .stats-row { display: flex; gap: 20px; flex-wrap: wrap; margin-bottom: 24px; }
  .stat-card { flex: 1; min-width: 130px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 24px 20px; display: flex; align-items: center; gap: 14px; position: relative; overflow: hidden; animation: fadeSlideUp 0.5s ease both; transition: transform 0.2s, border-color 0.2s; }
  .stat-card:hover { transform: translateY(-3px); border-color: rgba(255,255,255,0.12); }
  .stat-glow { position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); width: 80%; height: 40px; opacity: 0.08; border-radius: 50%; filter: blur(20px); }
  .stat-icon { font-size: 22px; flex-shrink: 0; }
  .stat-value { font-size: 24px; font-weight: 800; letter-spacing: -0.04em; }
  .stat-label { font-size: 11px; color: var(--muted); font-family: 'Syne', sans-serif; text-transform: uppercase; letter-spacing: 0.07em; margin-top: 2px; }

  .ai-report-banner { 
    display: flex; gap: 16px; padding: 20px 24px; 
    background: linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08));
    border: 1px solid rgba(99,102,241,0.25); border-radius: 20px; 
    margin-bottom: 24px; animation: slideUp 0.5s ease both; flex: 1;
  }
  .ai-report-icon { font-size: 28px; }
  .ai-report-title { font-size: 13px; font-weight: 800; color: #a5b4fc; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em; }
  .ai-report-text { font-size: 14px; color: white; line-height: 1.5; font-weight: 500; }
  .time-insight-badge { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 100px; background: rgba(56,189,248,0.15); border: 1px solid rgba(56,189,248,0.3); color: #7dd3fc; font-size: 12px; font-weight: 600; margin-top: 12px; }

  /* ⚠️ RISK ALERTS */
  .risk-alerts-container { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }
  .risk-alert { padding: 12px 18px; border-radius: 12px; background: rgba(248,113,113,0.1); border: 1px solid rgba(248,113,113,0.3); color: #fca5a5; font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 10px; animation: fadeSlideUp 0.4s ease both; }

  /* 🎯 TODAY'S FOCUS */
  .focus-card { background: linear-gradient(135deg, rgba(74,222,128,0.08), rgba(56,189,248,0.08)); border: 1px solid rgba(74,222,128,0.2); border-radius: 20px; padding: 24px; margin-bottom: 24px; animation: fadeSlideUp 0.5s ease both; }
  .focus-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 12px; }
  .fc-title { font-size: 16px; font-weight: 800; color: white; }
  .fc-badge { font-size: 10px; padding: 3px 8px; border-radius: 100px; background: rgba(255,255,255,0.1); color: var(--muted); text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; }
  .fc-list { list-style: none; display: flex; flex-direction: column; gap: 12px; }
  .fc-item { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: #e2e8f0; }
  .fc-bullet { width: 8px; height: 8px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 10px rgba(74,222,128,0.5); }

  /* CONSISTENCY */
  .two-col-summary { display: flex; gap: 20px; margin-bottom: 24px; align-items: stretch; }
  .consistency-box { display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 20px; min-width: 160px; flex-shrink: 0; }
  .const-ring-wrapper { position: relative; width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px; }
  .const-circular-chart { display: block; width: 100%; height: 100%; max-width: 80%; max-height: 250px; }
  .const-circle-bg { fill: none; stroke: rgba(255,255,255,0.05); stroke-width: 2.5; }
  .const-circle { fill: none; stroke-width: 2.5; stroke-linecap: round; stroke: #a78bfa; filter: drop-shadow(0 0 4px rgba(167,139,250,0.5)); transition: stroke-dasharray 1s ease-out; }
  .const-score { position: absolute; font-size: 24px; font-weight: 800; color: white; display: flex; align-items: baseline; }
  .const-pct { font-size: 12px; color: var(--muted); font-weight: 700; margin-left: 2px; }
  .const-label { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }

  @media (max-width: 768px) {
    .two-col-summary { flex-direction: column; }
  }


  .streak-card { flex: 0 0 auto; min-width: 140px; background: linear-gradient(135deg, rgba(250,204,21,0.12), rgba(251,146,60,0.08)); border: 1px solid rgba(250,204,21,0.2); border-radius: 16px; padding: 20px 18px; text-align: center; position: relative; overflow: hidden; animation: fadeSlideUp 0.5s ease 0.35s both; transition: transform 0.2s; }
  .streak-card:hover { transform: translateY(-3px); }
  .streak-bg { position: absolute; inset: 0; background: radial-gradient(circle at 50% 120%, rgba(250,204,21,0.15), transparent 60%); }
  .streak-content { position: relative; }
  .streak-flame { font-size: 28px; animation: flicker 1.5s ease-in-out infinite alternate; }
  @keyframes flicker { from { transform: scale(1) rotate(-2deg); } to { transform: scale(1.08) rotate(2deg); } }
  .streak-num { font-size: 32px; font-weight: 800; letter-spacing: -0.05em; color: #facc15; line-height: 1.1; margin-top: 4px; }
  .streak-txt { font-size: 11px; color: rgba(250,204,21,0.7); font-family: 'Syne', sans-serif; text-transform: uppercase; letter-spacing: 0.08em; }
  .streak-sub { font-size: 12px; color: var(--muted); margin-top: 6px; }

  /* Heatmap */
  .heatmap-container { overflow-x: auto; }
  .heatmap-grid { display: flex; gap: 3px; padding: 4px 0; }
  .heatmap-col { display: flex; flex-direction: column; gap: 3px; }
  .heatmap-cell { width: 14px; height: 14px; border-radius: 3px; transition: transform 0.15s, opacity 0.15s; cursor: pointer; }
  .heatmap-cell:hover { transform: scale(1.4); opacity: 0.9; }
  .heatmap-legend { display: flex; align-items: center; gap: 4px; margin-top: 8px; justify-content: flex-end; }
  .heatmap-legend-label { font-size: 10px; color: var(--muted); font-family: 'Syne', sans-serif; }
  .heatmap-cell-sm { width: 12px; height: 12px; border-radius: 2px; }

  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 24px; backdrop-filter: blur(10px); animation: fadeSlideUp 0.5s ease 0.2s both; position: relative; overflow: hidden; }
  .panel::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent); }
  .panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-wrap: wrap; gap: 8px; }
  .panel-title { font-size: 15px; font-weight: 700; }
  .panel-badge { font-size: 10px; font-family: 'Syne', sans-serif; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); padding: 3px 10px; border-radius: 100px; border: 1px solid var(--border); background: rgba(0,0,0,0.2); }

  .insights-list { display: flex; flex-direction: column; gap: 10px; }
  .insight-row { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; background: rgba(0,0,0,0.2); border-radius: 12px; border-left: 3px solid var(--accent); animation: fadeSlideUp 0.4s ease both; transition: transform 0.2s; }
  .insight-row:hover { transform: translateX(3px); }
  .insight-icon { font-size: 16px; flex-shrink: 0; margin-top: 1px; }
  .insight-text { font-size: 13px; color: var(--text); line-height: 1.5; }

  .perf-banner { display: flex; align-items: center; gap: 20px; padding: 20px 24px; background: linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.06)); border: 1px solid rgba(99,102,241,0.2); border-radius: 16px; animation: fadeSlideUp 0.5s ease 0.4s both; }
  .perf-icon { font-size: 32px; flex-shrink: 0; }
  .perf-title { font-size: 15px; font-weight: 600; }
  .perf-sub { font-size: 12px; color: var(--muted); margin-top: 3px; font-family: 'Syne', sans-serif; }

  .tab-content { animation: fadeSlideUp 0.4s ease both; }
  @keyframes fadeSlideUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }

  /* Weekly day cards */
  .weekly-summary-row { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 20px; }
  .weekly-day-card { flex: 1; min-width: 80px; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 14px 10px; text-align: center; transition: all 0.2s; animation: fadeSlideUp 0.4s ease both; }
  .weekly-day-card.has-data { border-color: rgba(99,102,241,0.2); background: rgba(99,102,241,0.05); }
  .weekly-day-card:hover { transform: translateY(-2px); }
  .weekly-day-label { font-size: 11px; font-family: 'Syne', sans-serif; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
  .weekly-day-score { font-size: 22px; font-weight: 800; letter-spacing: -0.04em; }
  .weekly-day-entries { font-size: 10px; color: var(--muted); margin-top: 4px; font-family: 'Syne', sans-serif; }

  /* History */
  .history-list { display: flex; flex-direction: column; gap: 12px; }
  .history-item { display: flex; align-items: center; justify-content: space-between; gap: 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 18px 22px; animation: fadeSlideUp 0.4s ease both; transition: transform 0.2s, border-color 0.2s; }
  .history-item:hover { transform: translateX(4px); border-color: rgba(255,255,255,0.1); }
  .history-left { flex: 1; min-width: 0; }
  .history-date-row { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; flex-wrap: wrap; }
  .history-date { font-size: 11px; font-family: 'Syne', sans-serif; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
  .history-time { font-size: 11px; font-family: 'Syne', sans-serif; color: rgba(99,102,241,0.7); padding: 2px 8px; background: rgba(99,102,241,0.08); border-radius: 6px; }
  .history-mood { font-size: 16px; }
  .history-text { font-size: 14px; color: var(--text); line-height: 1.5; margin-bottom: 10px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .history-tags { display: flex; gap: 6px; flex-wrap: wrap; }
  .tag { font-size: 11px; padding: 3px 10px; border-radius: 100px; font-family: 'Syne', sans-serif; letter-spacing: 0.04em; }
  .tag-blue { background: rgba(56,189,248,0.1); border: 1px solid rgba(56,189,248,0.25); color: #7dd3fc; }
  .tag-green { background: rgba(74,222,128,0.1); border: 1px solid rgba(74,222,128,0.25); color: #86efac; }
  .tag-purple { background: rgba(167,139,250,0.1); border: 1px solid rgba(167,139,250,0.25); color: #c4b5fd; }
  .tag-cyan { background: rgba(34,211,238,0.1); border: 1px solid rgba(34,211,238,0.25); color: #67e8f9; }
  .tag-pink { background: rgba(244,114,182,0.1); border: 1px solid rgba(244,114,182,0.25); color: #f9a8d4; }
  .history-right { text-align: center; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; }
  .history-score { font-size: 26px; font-weight: 800; letter-spacing: -0.04em; border: 2px solid; width: 60px; height: 60px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: 'Syne', sans-serif; background: rgba(0,0,0,0.3); }
  .history-score-label { font-size: 10px; color: var(--muted); margin-top: 4px; text-transform: uppercase; letter-spacing: 0.06em; }
  .delete-btn { margin-top: 6px; background: none; border: 1px solid rgba(248,113,113,0.2); color: rgba(248,113,113,0.5); width: 24px; height: 24px; border-radius: 50%; font-size: 10px; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; justify-content: center; }
  .delete-btn:hover { background: rgba(248,113,113,0.15); color: #f87171; border-color: rgba(248,113,113,0.4); }
  .delete-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .empty-state { text-align: center; padding: 60px 24px; color: var(--muted); }
  .empty-icon { font-size: 48px; margin-bottom: 16px; }
  .btn-primary-sm { margin-top: 16px; display: inline-block; padding: 10px 22px; background: linear-gradient(135deg, #6366f1, #818cf8); color: white; border: none; border-radius: 10px; font-family: 'Syne', sans-serif; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
  .btn-primary-sm:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(99,102,241,0.35); }

  .center-screen { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background: #050810; gap: 16px; }
  .loader-ring { width: 40px; height: 40px; border: 3px solid rgba(255,255,255,0.08); border-top-color: #6366f1; border-radius: 50%; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .loader-txt { font-size: 14px; color: var(--muted); font-family: 'Syne', sans-serif; }

  @media (max-width: 900px) {
    .sidebar { display: none; }
    .mobile-header { display: flex; }
    .mobile-overlay { display: flex; }
    .mobile-tabs { display: flex; }
    .mobile-bottom-bar { display: flex; }
    .main { padding: 80px 16px 100px; }
    .two-col { grid-template-columns: 1fr; }
    .stats-row { gap: 10px; }
    .stat-card { min-width: 45%; flex: 1 1 45%; padding: 16px 14px; }
    .stat-value { font-size: 20px; }
    .streak-card { min-width: 100%; }
    .page-title { font-size: 22px; }
    .panel { padding: 18px; border-radius: 16px; }
    .perf-banner { flex-direction: column; text-align: center; gap: 12px; padding: 18px; }
    .history-item { padding: 14px 16px; gap: 14px; }
    .history-score { width: 50px; height: 50px; font-size: 22px; }
    .topbar { margin-bottom: 20px; }
    .avatar { display: none; }
    .weekly-summary-row { gap: 8px; }
    .weekly-day-card { min-width: 60px; padding: 10px 6px; }
    .weekly-day-score { font-size: 18px; }
    .heatmap-cell { width: 11px; height: 11px; }
  }

  @media (max-width: 480px) {
    .stat-card { min-width: 100%; }
    .main { padding: 76px 12px 90px; }
    .page-title { font-size: 20px; }
    .history-text { font-size: 13px; }
    .tag { font-size: 10px; padding: 2px 8px; }
    .weekly-day-card { min-width: 40px; }
  }

  @media (min-width: 901px) {
    .mobile-header { display: none !important; }
    .mobile-overlay { display: none !important; }
    .mobile-tabs { display: none !important; }
    .bottom-nav { display: none !important; }
  }
`;