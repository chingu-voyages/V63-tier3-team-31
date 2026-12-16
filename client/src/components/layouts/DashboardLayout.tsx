import { Outlet } from "react-router";
import DashboardHeader from "./DashboardHeader";
import Sidebar from "./navigation/SideBar";
import BottomNavigation from "./navigation/BottomNavigation";
import FooterBottom from "./footer/FooterBottom";

export default function DashboardLayout() {
    return (
        <div className="min-h-screen bg-[#F8F9FA]">
            <div className="fixed inset-y-0 left-0 hidden md:block">
                <Sidebar />
            </div>

            <div className="flex min-h-screen w-full flex-col md:ml-24 md:w-auto lg:ml-72.5">
                <DashboardHeader />

                <main className="flex-1 pb-24 md:pb-0">
                    <Outlet />
                </main>
                <FooterBottom />
            </div>

            <BottomNavigation />
        </div>
    );
}