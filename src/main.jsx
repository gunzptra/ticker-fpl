import React from "react";
import { createRoot } from "react-dom/client";
import Ticker from "./Ticker.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Ticker />
  </React.StrictMode>
);
