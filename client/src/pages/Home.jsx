/* Home.jsx - Temporary home page. Home ka asli design (hero, best sellers, search) baad mein
   legacy/index.html + legacy/js/home.js se port hoga - team decide kare kis ke paas hai. */
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useTitle } from "../components/Feedback.jsx";
import { SITE } from "../components/Layout.jsx";

export default function Home() {
  useTitle("");
  const { user } = useAuth();
  return (
    <main className="page-shell home-temp">
      <section className="temp-hero">
        <img src={SITE.logo} alt="" width="96" height="96" />
        <h1>{SITE.name}</h1>
        <p className="hand">{SITE.tagline}</p>
        <p className="muted">React + Express version is being built. {user ? `You're logged in as ${user.name} (${user.role}).` : "Log in or sign up to try the new account system."}</p>
        <div className="btn-row center">
          {!user ? <><Link className="btn btn-main" to="/login">Log in</Link><Link className="btn btn-outline" to="/signup">Sign up</Link></>
            : <><Link className="btn btn-main" to="/profile">My profile</Link><Link className="btn btn-outline" to="/notifications">Notifications</Link></>}
        </div>
      </section>
    </main>
  );
}
