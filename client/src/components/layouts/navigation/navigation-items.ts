import {
  LayoutGrid,
  CalendarDays,
  ClipboardCheck,
  ChartNoAxesColumn
} from "lucide-react";

export const navigationItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutGrid },
  { label: "Events", path: "/events", icon: CalendarDays },
  { label: "Check-in", path: "/check-in", icon: ClipboardCheck },
  { label: "Analytics", path: "/analytics", icon: ChartNoAxesColumn }
];