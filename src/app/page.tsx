import { daylightFonts } from "./daylight-fonts";
import EthnBooking from "@/components/booking/ethn-booking";
import UpcomingOpenPlays from "@/components/landing/upcoming-open-plays";

export const metadata = { title: "ETHN Courts — Book a court", description: "Choose a court and request a reservation." };

export default function Home() {
  return <div className={`daylight ${daylightFonts}`}><EthnBooking afterBooking={<UpcomingOpenPlays />} /></div>;
}
