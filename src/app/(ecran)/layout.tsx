import ScreenBar from "@/components/ScreenBar";
import { IS_DEMO } from "@/lib/content";

export default function EcranLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="crt-wrap">
      <ScreenBar />
      <div className="crt-bezel">
        <main className="crt">
          <div className="crt-scroll">
            {IS_DEMO ? <div className="demo-banner">■ MODE DÉMO · CONTENU FICTIF (dossier demo/)</div> : null}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
