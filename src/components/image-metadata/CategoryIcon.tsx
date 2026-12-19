import { CalendarIcon } from "@phosphor-icons/react/dist/ssr/Calendar";
import { CameraIcon } from "@phosphor-icons/react/dist/ssr/Camera";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { InfoIcon } from "@phosphor-icons/react/dist/ssr/Info";
import { MapPinIcon } from "@phosphor-icons/react/dist/ssr/MapPin";
import { MonitorIcon } from "@phosphor-icons/react/dist/ssr/Monitor";
import { UserIcon } from "@phosphor-icons/react/dist/ssr/User";
import shared from "../ui/Shared.module.css";
export default function CategoryIcon({ icon }: { icon: string }) {
  switch (icon) {
    case "camera":
      return <CameraIcon aria-hidden="true" className={shared.icon} />;
    case "image":
      return <ImageIcon aria-hidden="true" className={shared.icon} />;
    case "gps":
      return <MapPinIcon aria-hidden="true" className={shared.icon} />;
    case "dates":
      return <CalendarIcon aria-hidden="true" className={shared.icon} />;
    case "author":
      return <UserIcon aria-hidden="true" className={shared.icon} />;
    case "software":
      return <MonitorIcon aria-hidden="true" className={shared.icon} />;
    default:
      return <InfoIcon aria-hidden="true" className={shared.icon} />;
  }
}
