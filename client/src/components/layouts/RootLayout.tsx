import { Outlet } from "react-router";
import Footer from "./footer/Footer";
import NavBar from "@/features/home-page/components/NavBar";

export default function RootLayout() {
    return (
        <>
            <NavBar />
            <Outlet />
            <Footer />
        </>
    );
}