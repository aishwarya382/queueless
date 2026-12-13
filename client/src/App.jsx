import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Navbar from "./components/Navbar";
import BottomNav from "./components/BottomNav";
import OfflineNotice from "./components/OfflineNotice";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute from "./components/RoleRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import StaffLogin from "./pages/StaffLogin";
import AdminLogin from "./pages/AdminLogin";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AcceptInvite from "./pages/AcceptInvite";
import BrowseQueues from "./pages/BrowseQueues";
import QueueDetail from "./pages/QueueDetail";
import CustomerHome from "./pages/CustomerHome";
import LiveTicket from "./pages/LiveTicket";
import MyTickets from "./pages/MyTickets";
import ManageDevices from "./pages/ManageDevices";
import StaffDashboard from "./pages/StaffDashboard";
import CounterControl from "./pages/CounterControl";
import BranchDashboard from "./pages/BranchDashboard";
import OrgDashboard from "./pages/OrgDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import DisplayScreen from "./pages/DisplayScreen";
import NotFound from "./pages/NotFound";

function AppLayout() {
  const location = useLocation();
  const hideChrome =
    location.pathname.startsWith("/display/") || location.pathname === "/admin/login";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <OfflineNotice />
      {!hideChrome && <Navbar />}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/staff/login" element={<StaffLogin />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />

        <Route path="/queues" element={<BrowseQueues />} />
        <Route path="/queues/:id" element={<QueueDetail />} />
        <Route path="/display/:queueId" element={<DisplayScreen />} />

        <Route
          path="/app/home"
          element={
            <ProtectedRoute loginPath="/login">
              <RoleRoute allowedRoles={["customer"]} loginPath="/login">
                <CustomerHome />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/tokens/:id"
          element={
            <ProtectedRoute loginPath="/login">
              <RoleRoute allowedRoles={["customer"]} loginPath="/login">
                <LiveTicket />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-tickets"
          element={
            <ProtectedRoute loginPath="/login">
              <RoleRoute allowedRoles={["customer"]} loginPath="/login">
                <MyTickets />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/devices"
          element={
            <ProtectedRoute loginPath="/login">
              <ManageDevices />
            </ProtectedRoute>
          }
        />

        <Route
          path="/staff/dashboard"
          element={
            <ProtectedRoute loginPath="/staff/login">
              <RoleRoute
                allowedRoles={["staff", "branch_manager", "org_admin", "super_admin"]}
                loginPath="/staff/login"
              >
                <StaffDashboard />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/queues/:id"
          element={
            <ProtectedRoute loginPath="/staff/login">
              <RoleRoute
                allowedRoles={["staff", "branch_manager", "org_admin", "super_admin"]}
                loginPath="/staff/login"
              >
                <CounterControl />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/branch/dashboard"
          element={
            <ProtectedRoute loginPath="/staff/login">
              <RoleRoute
                allowedRoles={["branch_manager", "org_admin", "super_admin"]}
                loginPath="/staff/login"
              >
                <BranchDashboard />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/org/dashboard"
          element={
            <ProtectedRoute loginPath="/staff/login">
              <RoleRoute allowedRoles={["org_admin", "super_admin"]} loginPath="/staff/login">
                <OrgDashboard />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute loginPath="/admin/login">
              <RoleRoute allowedRoles={["super_admin"]} loginPath="/admin/login">
                <AdminDashboard />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
      {!hideChrome && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" />
          <AppLayout />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
