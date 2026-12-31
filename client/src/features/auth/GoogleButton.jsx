/* GoogleButton.jsx - "Sign in with Google" (Google Identity Services).
   Client ID: client/.env ki VITE_GOOGLE_CLIENT_ID, warna neeche wali PUBLIC_CLIENT_ID (GitHub par hai, poori team ke liye).
   Client ID secret nahi hoti (har visitor ke browser mein jati hai). Client SECRET kabhi kisi file mein na likho. */
import { useEffect, useRef, useState } from "react";

const PUBLIC_CLIENT_ID = "324379366052-rmnp5rriahrn6cect0fbsnb550etntpd.apps.googleusercontent.com";   // yahan wahi Client ID paste karo jo server/src/config/public.js mein hai
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || PUBLIC_CLIENT_ID;
let scriptPromise = null;

function loadGoogleScript() {
  if (window.google && window.google.accounts) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { scriptPromise = null; reject(new Error("Google script failed")); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function GoogleButton({ onCredential, text = "signin_with" }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let alive = true;
    loadGoogleScript()
      .then(() => {
        if (!alive || !ref.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (resp) => onCredential(resp.credential),
          ux_mode: "popup"
        });
        window.google.accounts.id.renderButton(ref.current, { theme: "outline", size: "large", shape: "pill", text, width: 300 });
      })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [onCredential, text]);

  if (!CLIENT_ID || failed) return null;
  return (
    <div className="google-wrap">
      <div className="or-line"><span>or</span></div>
      <div ref={ref}></div>
    </div>
  );
}
