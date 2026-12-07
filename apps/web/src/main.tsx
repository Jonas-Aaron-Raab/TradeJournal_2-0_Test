import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./global.css";

// Hier wird die React-App in das <div id="root"> aus index.html gehängt
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
