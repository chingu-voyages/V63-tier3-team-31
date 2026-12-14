import { Routes, Route } from "react-router";
import RootLayout from "./components/layouts/RootLayout";
import Home from "./features/home-page/Home";
import Dashboard from "./features/dashboard/Dashboard";
import DashboardLayout from "./components/layouts/DashboardLayout";
import Account from "./features/account/Account";
import Settings from "./features/settings/Settings";
import Analytics from "./features/analytics/Analytics";
import CheckIn from "./features/check-in/CheckIn";
import Events from "./features/events/Events";
import EventDetails from "./features/events/details/EventDetails";
import ProtectedRoute from "./features/auth/components/ProtectedRout";
import { Toaster } from "sonner";

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<Home />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="events" element={<Events />} />
            <Route path="events/:id" element={<EventDetails />} />
            <Route path="check-in" element={<CheckIn />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="account" element={<Account />} />
            <Route path="settings/:section?" element={<Settings />} />
          </Route >
        </Route>

      </Routes>
      <Toaster
        position="top-right"
        duration={4000}
        visibleToasts={3}
        richColors
        closeButton
        toastOptions={{
          classNames: {
            error: "!bg-red-600 !text-white !border-red-600",
          },
        }}
      />
    </>
  );
}