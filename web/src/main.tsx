import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import { AppShell } from "@/components/AppShell";
import { VenuePage } from "@/pages/VenuePage";
import { DatePage } from "@/pages/DatePage";
import { TimePage } from "@/pages/TimePage";
import { Home } from "@/pages/Home";
import { MyBookings } from "@/pages/MyBookings";
import { OwnerHome } from "@/pages/owner/OwnerHome";
import { NewVenue } from "@/pages/owner/NewVenue";
import { SiteSettings } from "@/pages/owner/SiteSettings";
import { EditVenue } from "@/pages/owner/EditVenue";
import { VenueSettings } from "@/pages/owner/VenueSettings";
import { Dashboard } from "@/pages/owner/Dashboard";
import { SearchPage } from "@/pages/SearchPage";
import { Privacy } from "@/pages/Privacy";
import { SettingsPage } from "@/pages/SettingsPage";
import { UsernamePage } from "@/pages/UsernamePage";
import { SignIn } from "@/pages/SignIn";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/bookings" element={<MyBookings />} />
        <Route path="/owner" element={<OwnerHome />} />
        <Route path="/owner/venues/new" element={<NewVenue />} />
        <Route path="/owner/:slug/site" element={<SiteSettings />} />
        <Route path="/owner/:slug/edit" element={<EditVenue />} />
        <Route path="/owner/:slug/settings" element={<VenueSettings />} />
        <Route path="/owner/:slug" element={<Dashboard />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/username" element={<UsernamePage />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/v/:slug" element={<VenuePage />} />
        <Route path="/v/:slug/date" element={<DatePage />} />
        <Route path="/v/:slug/time" element={<TimePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
