// Central API configuration
// In production, set NEXT_PUBLIC_API_URL in Vercel environment variables
// to point to your Railway backend URL (e.g., https://your-app.up.railway.app)
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8001";

export default API_BASE;
