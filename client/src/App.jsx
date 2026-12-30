/* App.jsx - Saare routes (owner: Member 1). Dusre members apni pages yahan "ROUTES" mein jodenge (PR se).
   Pages lazy load hoti hain - pehli dafa site jaldi khulti hai. */

import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { SiteLayout } from "./components/Layout.jsx";
import { RequireAuth, RequireAdmin, GuestOnly } from "./components/Guards.jsx";
import { Loading } from "./components/Feedback.jsx";
import { CartProvider } from "./features/orders/CartContext.jsx";
import { WishlistProvider } from "./features/catalog/WishlistContext.jsx";
import MotionEffects from "./features/motion/MotionEffects.jsx";

const Home = lazy(() => import("./pages/Home.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));

// Member 1
const LoginPage = lazy(() => import("./features/auth/LoginPage.jsx"));
const SignupPage = lazy(() => import("./features/auth/SignupPage.jsx"));
const ProfilePage = lazy(() => import("./features/profile/ProfilePage.jsx"));
const NotificationsPage = lazy(() => import("./features/notifications/NotificationsPage.jsx"));
const SubscriptionPage = lazy(() => import("./features/subscription/SubscriptionPage.jsx"));
const AdminLogin = lazy(() => import("./features/admin/AdminLogin.jsx"));
const AdminLayout = lazy(() => import("./features/admin/AdminLayout.jsx"));
const loadAdminPages = () => import("./features/admin/AdminPages.jsx");
const adminPage = (name) => lazy(() => loadAdminPages().then((m) => ({ default: m[name] })));
const AdminOverview = adminPage("AdminOverview");
const AdminBuyers = adminPage("AdminBuyers");
const AdminSellers = adminPage("AdminSellers");
const AdminPayments = adminPage("AdminPayments");
const AdminEmails = adminPage("AdminEmails");
const AdminSettings = adminPage("AdminSettings");
const AdminChangePassword = adminPage("AdminChangePassword");

// Member 2
const ProductsPage = lazy(() => import("./features/catalog/ProductsPage.jsx"));
const ProductPage = lazy(() => import("./features/catalog/ProductPage.jsx"));
const ShopsPage = lazy(() => import("./features/catalog/ShopsPage.jsx"));
const ShopPage = lazy(() => import("./features/catalog/ShopPage.jsx"));
const WishlistPage = lazy(() => import("./features/catalog/WishlistPage.jsx"));
const GiftPlannerPage = lazy(() => import("./features/planner/GiftPlannerPage.jsx"));
const AdminCategoriesPage = lazy(() => import("./features/catalog/AdminCategoriesPage.jsx"));
const AdminReviewsPage = lazy(() => import("./features/catalog/AdminReviewsPage.jsx"));

// Member 3
const CartPage = lazy(() => import("./features/orders/CartPage.jsx"));
const CheckoutPage = lazy(() => import("./features/orders/CheckoutPage.jsx"));
const OrderConfirmationPage = lazy(() => import("./features/orders/OrderConfirmationPage.jsx"));
const OrdersPage = lazy(() => import("./features/orders/OrdersPage.jsx"));
const TrackingPage = lazy(() => import("./features/orders/TrackingPage.jsx"));
const AdminOrdersPage = lazy(() => import("./features/orders/AdminOrdersPage.jsx"));
// Member 4
const SellerDashboardPage = lazy(() => import("./features/seller/SellerDashboardPage.jsx"));
const SellerProductsPage = lazy(() => import("./features/seller/SellerProductsPage.jsx"));
const SellerShopSetupPage = lazy(() => import("./features/seller/SellerShopSetupPage.jsx"));
const SellerRegisterPage = lazy(() => import("./features/seller/SellerRegisterPage.jsx"));
const loadAdminM4 = () => import("./features/seller/AdminShopsProductsPages.jsx");
const AdminShopsPage = lazy(() => loadAdminM4().then((m) => ({ default: m.AdminShopsPage })));
const AdminProductsPage = lazy(() => loadAdminM4().then((m) => ({ default: m.AdminProductsPage })));

export default function App() {
  return (
    <CartProvider>
    <WishlistProvider>
      <MotionEffects />
      <Suspense fallback={<Loading />}>
        <Routes>
          {/* ---------- Public site (navbar + footer) ---------- */}
          <Route element={<SiteLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="/shops" element={<ShopsPage />} />
            <Route path="/shop/:id" element={<ShopPage />} />
            <Route path="/gift-planner" element={<GiftPlannerPage />} />
            <Route path="/cart" element={<CartPage />} />

            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
            </Route>

            {/* Koi bhi logged-in buyer/seller */}
            <Route element={<RequireAuth />}>
              <Route path="/seller/register" element={<SellerRegisterPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>

            {/* Sirf buyer (Member 2 + 3) */}
            <Route element={<RequireAuth roles={["buyer"]} />}>
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/tracking/:id" element={<TrackingPage />} />
              <Route path="/orders/:id/tracking" element={<TrackingPage />} />
            </Route>

            {/* Sirf seller */}
            <Route element={<RequireAuth roles={["seller"]} />}>
              <Route path="/seller/dashboard" element={<SellerDashboardPage />} />
              <Route path="/seller/products" element={<SellerProductsPage />} />
              <Route path="/seller/shop-setup" element={<SellerShopSetupPage />} />
              <Route path="/seller/subscription" element={<SubscriptionPage />} />
              {/* Member 4: /seller/dashboard, /seller/products, /seller/shop-setup ... */}
            </Route>

            {/* ======= ROUTES: dusre members yahan jodein =======
                Member 3: /cart, /checkout, /orders, /orders/:id/tracking
                Member 4: /seller/register, /seller/*
               ================================================== */}

            <Route path="*" element={<NotFound />} />
          </Route>

          {/* ---------- Admin (alag layout, alag login) ---------- */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route element={<RequireAdmin />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin/shops" element={<AdminShopsPage />} />
              <Route path="/admin/products" element={<AdminProductsPage />} />
              <Route path="/admin" element={<AdminOverview />} />
              <Route path="/admin/buyers" element={<AdminBuyers />} />
              <Route path="/admin/sellers" element={<AdminSellers />} />
              <Route path="/admin/orders" element={<AdminOrdersPage />} />
              <Route path="/admin/payments" element={<AdminPayments />} />
              <Route path="/admin/emails" element={<AdminEmails />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
              <Route path="/admin/notifications" element={<NotificationsPage />} />
              <Route path="/admin/change-password" element={<AdminChangePassword />} />
              <Route path="/admin/categories" element={<AdminCategoriesPage />} />
              <Route path="/admin/reviews" element={<AdminReviewsPage />} />
              {/* Member 4 ke admin pages yahan: /admin/shops, /admin/products */}
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </WishlistProvider>
    </CartProvider>
  );
}