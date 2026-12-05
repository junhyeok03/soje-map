import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./styles/soje.css";
import "./styles/site.css";

// 페이지마다 따로 불러와서 소개 페이지에는 지도 CSS·Leaflet이 실리지 않게 한다.
const PAGES = {
  "/": () => import("./home/Home.jsx"),
  "/story": () => import("./App.jsx"),
  "/map": () => import("./map/MapPage.jsx"),
};
// 끝의 /를 떼고 찾는다. 모르는 주소는 대표 페이지로 보낸다.
const path = window.location.pathname.replace(/\/+$/, "") || "/";
const Page = lazy(PAGES[path] ?? PAGES["/"]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </StrictMode>,
);
