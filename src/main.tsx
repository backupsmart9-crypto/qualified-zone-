import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeModeProvider } from "../helpers/themeMode";
import { GlobalContextProviders } from "../components/_globalContextProviders";
import HomePage from "../pages/_index";
import ToolPage from "../pages/tools.$tool";
import "../base.css";
const queryClient = new QueryClient();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <BrowserRouter>
          <GlobalContextProviders>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/tools/:tool" element={<ToolPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </GlobalContextProviders>
        </BrowserRouter>
      </ThemeModeProvider>
    </QueryClientProvider>
  </React.StrictMode>
);