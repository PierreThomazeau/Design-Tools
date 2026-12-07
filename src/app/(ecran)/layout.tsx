import ScreenBar from "@/components/ScreenBar";

export default function EcranLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="screen">
      <ScreenBar />
      <main className="page">{children}</main>
    </div>
  );
}
