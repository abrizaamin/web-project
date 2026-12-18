/* Guards.jsx - Protected routes (owner: Member 1)

   <Route element={<RequireAuth />}> ... </Route>                 // koi bhi login
   <Route element={<RequireAuth roles={["seller"]} />}> ... </Route> // sirf seller
   <Route element={<RequireAdmin />}> ... </Route>                // sirf admin

   NOTE: Ye sirf UI ke liye hai. Asli hifazat server par hai (requireAuth/requireRole). */
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth, homeFor } from "../context/AuthContext.jsx";
import { Loading } from "./Feedback.jsx";

export function RequireAuth({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user || user.role === "admin") {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user || user.role !== "admin") return <Navigate to="/admin/login" replace />;
  // Pehli login: pehle password badlo
  if (user.mustChangePassword && location.pathname !== "/admin/change-password") {
    return <Navigate to="/admin/change-password" replace />;
  }
  return <Outlet />;
}

/* Login/Signup page: pehle se login ho to wapas */
export function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}
