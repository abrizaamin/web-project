import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Development: React (5173) ki "/api" aur "/uploads" requests Express server (5000) par jati hain.
// Is tarah browser ko lagta hai sab ek hi site hai -> cookie bina CORS jhanjhat ke chalti hai.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:5000",
      "/uploads": "http://localhost:5000"
    }
  }
});
