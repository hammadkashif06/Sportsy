import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import { VenuePage } from "@/pages/VenuePage";
import { Home } from "@/pages/Home";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/v/:slug" element={<VenuePage />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
