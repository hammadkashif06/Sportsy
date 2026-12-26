import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import { VenuePage } from "@/pages/VenuePage";
import { DatePage } from "@/pages/DatePage";
import { TimePage } from "@/pages/TimePage";
import { Home } from "@/pages/Home";
import { MyBookings } from "@/pages/MyBookings";
import { SettingsPage } from "@/pages/SettingsPage";
import { UsernamePage } from "@/pages/UsernamePage";
import { SignIn } from "@/pages/SignIn";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/bookings" element={<MyBookings />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/username" element={<UsernamePage />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/v/:slug" element={<VenuePage />} />
        <Route path="/v/:slug/date" element={<DatePage />} />
        <Route path="/v/:slug/time" element={<TimePage />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
