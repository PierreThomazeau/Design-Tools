import Home from "@/components/Home";
import { getCounts, IS_DEMO } from "@/lib/content";

export default function Page() {
  return <Home counts={getCounts()} demo={IS_DEMO} />;
}
