import { Navigate } from "react-router-dom";
import { useAuth, getDashboardPath } from "../context/AuthContext";
import Loader from "./Loader";

export default function RoleRoute({ children, allowedRoles = [], loginPath = "/login" }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return <Loader text="Checking permissions..." />;
  }

  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to={getDashboardPath(role)} replace />;
  }

  return children;
}
