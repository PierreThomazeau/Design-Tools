// Rejoué à chaque navigation : la page entre en cascade (voir .enter dans globals.css).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="enter">{children}</div>;
}
