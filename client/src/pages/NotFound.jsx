import { Link } from "react-router-dom";
import { EmptyBox, useTitle } from "../components/Feedback.jsx";

export default function NotFound() {
  useTitle("Page not found");
  return (
    <main className="page-shell">
      <EmptyBox icon="🧶" title="This page wandered off">
        <p className="muted">It may still be under construction.</p>
        <Link className="btn btn-main" to="/">Go home</Link>
      </EmptyBox>
    </main>
  );
}
