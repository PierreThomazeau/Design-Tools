import Home from "@/components/Home";
import { getCounts, isFictif } from "@/lib/content";
import { DISKS } from "@/lib/disks";

export default function Page() {
  const counts = getCounts();
  const demo = DISKS.some((d) => isFictif(d.id));
  const built = new Date().toISOString().slice(0, 10);
  return <Home counts={counts} demo={demo} built={built} />;
}
