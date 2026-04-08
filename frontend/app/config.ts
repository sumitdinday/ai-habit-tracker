// Central API configuration
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8001";

// Debugging for production (you'll see this in Browser Console)
console.log("Connect to Backend at:", API_BASE);

export default API_BASE;
