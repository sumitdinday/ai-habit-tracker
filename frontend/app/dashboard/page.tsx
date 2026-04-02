"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // 🔥 FIXED: TOKEN + PROTECTION
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      window.location.href = "/login"; // redirect if not logged in
      return;
    }

    axios
      .get("http://127.0.0.1:8001/dashboard", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      .then((res) => {
        setData(res.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setError("Unauthorized or failed ❌");
        setLoading(false);
      });
  }, []);

  if (loading) return <div style={centerStyle}>Loading...</div>;
  if (error) return <div style={centerStyle}>{error}</div>;

  // 📊 Summary Chart
  const summaryChart = {
    labels: ["Study", "Exercise"],
    datasets: [
      {
        label: "Habits",
        data: [
          data?.summary?.study_days || 0,
          data?.summary?.exercise_days || 0,
        ],
        backgroundColor: ["#6366f1", "#22c55e"],
      },
    ],
  };

  

  // 📈 Weekly Data FIXED (separate study & exercise)
const studyData: any = {};
const exerciseData: any = {};

data?.data?.forEach((item: any) => {
  const day = item.date;

  if (!studyData[day]) studyData[day] = 0;
  if (!exerciseData[day]) exerciseData[day] = 0;

  if (item.analysis?.study) studyData[day] += 1;
  if (item.analysis?.exercise) exerciseData[day] += 1;
});

const labels = Object.keys(studyData).sort(
  (a, b) => new Date(a).getTime() - new Date(b).getTime()
);

const weeklyChart = {
  labels: labels,
  datasets: [
    {
      label: "Study Trend",
      data: labels.map((day) => studyData[day]),
      backgroundColor: "#38bdf8",
    },
    {
      label: "Exercise Trend",
      data: labels.map((day) => exerciseData[day]),
      backgroundColor: "#4ade80",
    },
  ],
};

  // 🧠 SMART AI INSIGHTS (UPGRADED)
  const getInsights = () => {
    const insights: string[] = [];

    const study = data?.summary?.study_days || 0;
    const exercise = data?.summary?.exercise_days || 0;
    const streak = data?.streak || 0;

    if (study >= 5) {
      insights.push("🔥 You’re highly consistent with study habits!");
    } else if (study >= 2) {
      insights.push("📚 Good progress, push for daily consistency.");
    } else {
      insights.push("⚠️ Low study activity detected.");
    }

    if (exercise >= 5) {
      insights.push("💪 Excellent physical activity routine!");
    } else if (exercise > 0) {
      insights.push("🏃 Try increasing workout frequency.");
    } else {
      insights.push("🚨 No exercise detected. Health risk ⚠️");
    }

    if (streak >= 5) {
      insights.push(`🔥 ${streak}-day streak = strong discipline!`);
    } else if (streak >= 2) {
      insights.push(`⚡ ${streak}-day streak — keep going!`);
    } else {
      insights.push("📉 No active streak — start today.");
    }

    return insights;
  };

  const insights = getInsights();

  // 🔥 LOGOUT FUNCTION
  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  return (
    <div style={containerStyle}>
      {/* HEADER */}
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <h1 style={titleStyle}>Dashboard 📊</h1>
        <button onClick={handleLogout} style={logoutBtn}>
          Logout
        </button>
      </div>

      {/* 🔥 STATS */}
      <div style={cardContainer}>
        <Card title="Total Entries" value={data?.summary?.total_entries} />
        <Card title="Study Days" value={data?.summary?.study_days} />
        <Card title="Exercise Days" value={data?.summary?.exercise_days} />
        <Card title="🔥 Streak" value={data?.streak} />
        <Card
          title="⭐ Avg Score"
          value={
            data?.summary?.avg_score
              ? Number(data.summary.avg_score)
              : 0
          }
        />
        <Card title="😊 Avg Sentiment" value={data?.summary?.avg_sentiment || 0} />
        <div
  style={{
    background: "#1e293b",
    padding: "15px",
    borderRadius: "12px",
    marginTop: "20px",
  }}
>
  <h3>🔥 Current Streak</h3>
  <h2>{data?.streak || 0} days</h2>
</div>
      </div>

      {/* 📊 Chart */}
      <div style={chartBox}>
        <Bar data={summaryChart} />
      </div>

      {/* 📈 Weekly Progress (Improved) */}
      <h3 style={{ marginTop: "20px" }}>📈 Performance Insight</h3>

<p>
  {data?.streak > 5
    ? "🔥 You're highly consistent!"
    : data?.streak > 2
    ? "⚡ Good progress, keep going!"
    : "📉 Try building a streak."}
</p>
<h2 style={sectionTitle}>Weekly Progress 📈</h2>

<div style={chartBox}>
  <Bar
    data={weeklyChart}
    options={{
      responsive: true,
      plugins: {
        legend: {
          labels: {
            color: "white",
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: "white",
          },
          grid: {
            color: "rgba(255,255,255,0.1)",
          },
        },
        y: {
          ticks: {
            color: "white",
          },
          grid: {
            color: "rgba(255,255,255,0.1)",
          },
          beginAtZero: true,
        },
      },
    }}
  />
</div>
      {/* 🧠 Insights */}
      <h2 style={sectionTitle}>AI Insights 🤖</h2>
      <div style={insightBox}>
        {insights.map((i, idx) => (
          <p key={idx}>• {i}</p>
        ))}
      </div>

      {/* 📜 History */}
      <h2 style={sectionTitle}>History</h2>

      {data?.data?.map((item: any, index: number) => (
  <div key={index} style={historyCard}>
    <p><b>{item.date}</b></p>
    <p>{item.text}</p>

    <p style={{ marginTop: "5px" }}>
      🔥 Score: <b>{item.score || 0}</b>
    </p>

    <div style={{ marginTop: "8px" }}>
      {item.analysis?.study && <span>📚 </span>}
      {item.analysis?.exercise && <span>🏋️ </span>}
      {item.analysis?.sleep && <span>😴 </span>}
    </div>
  </div>
))}
    </div>
  );
}

/* COMPONENT */
const Card = ({ title, value }: any) => (
  <div style={cardStyle}>
    <p>{title}</p>
    <h2>{value ?? 0}</h2>
  </div>
);


/* STYLES */

const containerStyle = {
  padding: "40px",
  background: "#0f172a",
  minHeight: "100vh",
  color: "white",
};

const titleStyle = {
  fontSize: "32px",
};

const sectionTitle = {
  marginTop: "30px",
};

const cardContainer = {
  display: "flex",
  gap: "20px",
  flexWrap: "wrap" as const,
};

const cardStyle = {
  background: "#1e293b",
  padding: "20px",
  borderRadius: "12px",
  minWidth: "150px",
  textAlign: "center" as const,
};

const chartBox = {
  background: "#1e293b",
  padding: "20px",
  borderRadius: "12px",
  marginTop: "20px",
};

const insightBox = {
  background: "#1e293b",
  padding: "20px",
  borderRadius: "12px",
};

const historyCard = {
  background: "#1e293b",
  padding: "15px",
  marginTop: "10px",
  borderRadius: "10px",
};

const logoutBtn = {
  background: "#ef4444",
  border: "none",
  padding: "10px",
  borderRadius: "8px",
  color: "white",
  cursor: "pointer",
};

const centerStyle = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  height: "100vh",
  color: "white",
};