export const API_URL = import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:3000" : "https://manish-portfolio-backend-g01w.onrender.com");
export const SITE_URL = import.meta.env.VITE_SITE_URL || "https://portfolio-roan-xi-79.vercel.app";
export const IS_STAGING = import.meta.env.VITE_DEPLOYMENT_ENV === "staging";
