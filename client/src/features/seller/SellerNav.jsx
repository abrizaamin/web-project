import { NavLink } from "react-router-dom";

export default function SellerNav() {
  return (
    <nav className="seller-nav" aria-label="Seller Studio sections">
      <NavLink to="/seller/dashboard">Dashboard</NavLink>
      <NavLink to="/seller/products">Products</NavLink>
      <NavLink to="/seller/shop-setup">Shop Settings</NavLink>
      <NavLink to="/seller/subscription">My Plan</NavLink>
    </nav>
  );
}