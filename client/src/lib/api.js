/* api.js - SHARED API client (owner: Member 1). Sab members isi se backend ko call karein:

   import api, { getErrorMessage } from "../../lib/api.js";
   const { data } = await api.get("/products");        // data = server ka { data } wala hissa
   await api.post("/orders", { items });

   - baseURL "/api" hai, to sirf "/products" likho
   - cookie (login) khud jaati hai (withCredentials)
   - response.data seedha server ka "data" hai (unwrap kar diya)
*/
import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 20000
});

// Server { data: X } bhejta hai -> hum response.data = X kar dete hain
api.interceptors.response.use(
  (response) => {
    if (response.data && typeof response.data === "object" && "data" in response.data) {
      response.data = response.data.data;
    }
    return response;
  },
  (error) => {
    // 401 aaye to AuthContext ko bata do (session khatam)
    if (error.response && error.response.status === 401 && !String(error.config && error.config.url).includes("/auth/")) {
      window.dispatchEvent(new CustomEvent("wp:unauthorized"));
    }
    return Promise.reject(error);
  }
);

/* Kisi bhi error se user ke liye saaf message */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error && error.response && error.response.data && error.response.data.error) {
    return error.response.data.error.message || fallback;
  }
  if (error && error.code === "ECONNABORTED") return "The server is taking too long. Please try again.";
  if (error && error.message === "Network Error") return "Can't reach the server. Is it running?";
  return fallback;
}

/* Form ke field errors: { email: "Already registered" } */
export function getFieldErrors(error) {
  return (error && error.response && error.response.data && error.response.data.error && error.response.data.error.fields) || {};
}

export default api;
