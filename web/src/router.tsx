import { Outlet, ScrollRestoration, createBrowserRouter } from "react-router";
import { Landing } from "./routes/landing";
import { Login, Register } from "./routes/auth";
import { NotFound, RouteError } from "./routes/not-found";

function Root() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

/** The signed-in app is split out so the landing and auth pages stay light. */
const page =
  <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  async () => ({ Component: (await load())[name] });

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: "/", element: <Landing /> },
      { path: "/login", element: <Login /> },
      { path: "/join", element: <Register /> },
      {
        path: "/app",
        lazy: page(() => import("./routes/app/shell"), "AppShell"),
        HydrateFallback: () => null,
        children: [
          { index: true, lazy: page(() => import("./routes/app/dashboard"), "Dashboard") },
          { path: "tickets", lazy: page(() => import("./routes/app/tickets"), "Tickets") },
          { path: "tickets/new", lazy: page(() => import("./routes/app/new-ticket"), "NewTicket") },
          { path: "tickets/:id", lazy: page(() => import("./routes/app/ticket-detail"), "TicketPage") },
          { path: "rooms", lazy: page(() => import("./routes/app/rooms"), "Rooms") },
          { path: "team", lazy: page(() => import("./routes/app/team"), "Team") },
          { path: "settings", lazy: page(() => import("./routes/app/settings"), "Settings") },
          { path: "*", element: <NotFound inApp /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
