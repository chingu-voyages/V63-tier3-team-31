import { useMemo, useState } from "react";
import EmptyEventsState from "./components/EmptyEventsState";
import HappeningNowSection from "./components/HappeningNowSection";
import RecentActivitySection from "./components/RecentActivitySection";
import SummarySection from "./components/SummarySection";
import UpcomingSection from "./components/UpcomingSection";
import WelcomeBanner from "./components/WelcomeBanner";
import { mockDashboardData } from "./data/mockDashboardData";
import type { DashboardStatus } from "./types";
import { useAuth } from "../auth/context/AuthContext";
import DashboardSkeleton from "./components/skeleton/DasboardSkeleton";
import DashboardErrorState from "./components/DashboardErrorState";

export default function Dashboard() {
    // replace these later with real API state
    const { user } = useAuth();
    const [status, setStatus] = useState<DashboardStatus>("success");
    const data = useMemo(() => mockDashboardData, []);

    function handleCreateEvent() {
        console.log("Open create event flow");
    }

    function handleViewAllEvents() {
        console.log("Navigate to /events");
    }

    const hasNoEvents = data.summary.totalEvents === 0;

    return (
        <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            <WelcomeBanner
                userName={user?.name || "Guest"}
                onCreateEvent={handleCreateEvent}
            />

            {status === "loading" ? (<DashboardSkeleton />)
                :
                status === "error" ? (<DashboardErrorState onRetry={() => { console.log("Not implemented yet...") }} />)
                    :
                    <>
                        <SummarySection summary={data.summary} />

                        {hasNoEvents ? (
                            <EmptyEventsState onCreateEvent={handleCreateEvent} />
                        ) : (
                            <>
                                <HappeningNowSection
                                    event={data.happeningNow}
                                />

                                <div className="grid min-w-0 grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                                    <div className="min-w-0">
                                        <UpcomingSection
                                            events={data.upcomingEvents}
                                            onViewAllEvents={handleViewAllEvents}
                                        />
                                    </div>

                                    <div className="min-w-0">
                                        <RecentActivitySection activities={data.recentActivity} />
                                    </div>
                                </div>
                            </>
                        )}
                    </>
            }
        </div>
    );
}