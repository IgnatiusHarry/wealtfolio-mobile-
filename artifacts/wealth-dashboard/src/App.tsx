// @ts-nocheck
import { Switch, Route, Redirect, Router as WouterRouter } from "wouter";
import { Toaster } from "react-hot-toast";
import { ThemeProvider } from "@/lib/theme";
import { SettingsProvider } from "@/lib/settings";
import { SkeletonStyles } from "@/components/Skeleton";
import { syncDemoFromUrl } from "@/lib/demoMode";

import Home from "@/pages/index";
import Landing from "@/pages/landing";
import Login from "@/pages/login";
import TradingAgent from "@/pages/Trading-agent";

syncDemoFromUrl();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/landing" component={Landing} />
      <Route path="/login" component={Login} />
      <Route path="/Trading-agent" component={TradingAgent} />
      <Route path="/trading-agent" component={TradingAgent} />
      <Route path="/dashboard">
        <Redirect to="/" />
      </Route>
      <Route>
        <Redirect to="/" />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <SettingsProvider>
      <ThemeProvider>
        <SkeletonStyles />
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "rgba(255,255,255,0.08)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              color: "var(--text-primary)",
              border: "1px solid rgba(255,255,255,0.12)",
              fontSize: "12px",
              borderRadius: "12px",
            },
            success: { iconTheme: { primary: "#10b981", secondary: "#fff" }, duration: 2500 },
            error: { iconTheme: { primary: "#ef4444", secondary: "#fff" }, duration: 4000 },
          }}
        />
      </ThemeProvider>
    </SettingsProvider>
  );
}

export default App;
