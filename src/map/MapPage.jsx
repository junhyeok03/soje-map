import { SiteHeader } from "../SiteHeader.jsx";
import { SojeMapExperience } from "./SojeMapExperience";
import "./map.css";

export default function MapPage() {
  return (
    <>
      <SiteHeader current="/map" />
      <SojeMapExperience />
    </>
  );
}
