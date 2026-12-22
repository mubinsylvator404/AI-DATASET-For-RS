import "@fontsource-variable/inter";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "./styles/index.css";
import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter, useRouteError } from "react-router";
import { Button, ButtonLink, Loading } from "./components/ui";
import { PublicLayout, SurveyLayout } from "./layouts/PublicLayout";
import { AboutYou } from "./pages/AboutYou";
import { Consent } from "./pages/Consent";
import { Landing } from "./pages/Landing";
import { Privacy } from "./pages/Privacy";
import { Review } from "./pages/Review";
import { Survey } from "./pages/Survey";
import { ThankYou } from "./pages/ThankYou";
import { LanguageProvider, useLang } from "./utils/i18n";

// Participants never download the admin pages or the chart library.
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const Login = lazy(() => import("./pages/admin/Login"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const Questions = lazy(() => import("./pages/admin/Questions"));
const Responses = lazy(() => import("./pages/admin/Responses"));
const Participants = lazy(() => import("./pages/admin/Participants"));
const Analytics = lazy(() => import("./pages/admin/Analytics"));
const Export = lazy(() => import("./pages/admin/Export"));
const Settings = lazy(() => import("./pages/admin/Settings"));

function Missing() {
  const { t } = useLang();
  return <div className="px-4 py-24 text-center"><h1 className="text-2xl font-bold">{t.notFound}</h1><ButtonLink to="/" className="mt-6">{t.home}</ButtonLink></div>;
}
function Crash() {
  const { t } = useLang();
  console.error(useRouteError());
  return <div className="px-4 py-24 text-center"><h1 className="text-2xl font-bold">{t.loadFailed}</h1><Button className="mt-6" onClick={() => location.reload()}>{t.retry}</Button></div>;
}

const router = createBrowserRouter([
  {
    errorElement: <Crash />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { path: "/", element: <Landing /> },
          { path: "/consent", element: <Consent /> },
          { path: "/about-you", element: <AboutYou /> },
          { path: "/privacy", element: <Privacy /> },
          { path: "/thank-you", element: <ThankYou /> },
          { element: <SurveyLayout />, children: [{ path: "/survey", element: <Survey /> }, { path: "/review", element: <Review /> }] },
          { path: "*", element: <Missing /> },
        ],
      },
      { path: "/admin/login", element: <Login /> },
      {
        path: "/admin", element: <AdminLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: "questions", element: <Questions /> },
          { path: "responses", element: <Responses /> },
          { path: "participants", element: <Participants /> },
          { path: "analytics", element: <Analytics /> },
          { path: "export", element: <Export /> },
          { path: "settings", element: <Settings /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
      <Suspense fallback={<Loading />}><RouterProvider router={router} /></Suspense>
    </LanguageProvider>
  </StrictMode>,
);
