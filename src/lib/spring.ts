// Ressorts façon Apple (WWDC « Designing Fluid Interfaces ») : on raisonne en
// amortissement (1 = pas de rebond, < 1 = rebond) et en réponse (secondes, plus
// petit = plus vif). Un ressort part toujours de sa valeur et de sa vitesse
// actuelles : il est interruptible par construction.

export type SpringCfg = { response: number; damping: number };

/** Défaut : critique, sans rebond. */
export const CALM: SpringCfg = { response: 0.38, damping: 1 };
/** Après un geste qui a de l'élan (lancer, éjection) : un peu de rebond. */
export const BOUNCY: SpringCfg = { response: 0.5, damping: 0.72 };

export class Spring {
  x: number;
  v = 0;
  target: number;
  constructor(x = 0) {
    this.x = x;
    this.target = x;
  }
  step(dt: number, { response, damping }: SpringCfg) {
    const w = (2 * Math.PI) / response;
    const k = w * w;
    const c = 2 * damping * w;
    const t = Math.min(dt, 1 / 20);
    const n = Math.max(1, Math.ceil(t * 240));
    const h = t / n;
    for (let i = 0; i < n; i++) {
      this.v += (-k * (this.x - this.target) - c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  /** Place la valeur sans animation (la vitesse est conservée si fournie). */
  jump(x: number, v = 0) {
    this.x = x;
    this.v = v;
  }
}

/** Trois ressorts indépendants : un mouvement 2D/3D se décompose par axe. */
export class Spring3 {
  x: Spring;
  y: Spring;
  z: Spring;
  constructor(x = 0, y = 0, z = 0) {
    this.x = new Spring(x);
    this.y = new Spring(y);
    this.z = new Spring(z);
  }
  to(x: number, y: number, z: number) {
    this.x.target = x;
    this.y.target = y;
    this.z.target = z;
  }
  jump(x: number, y: number, z: number) {
    this.x.jump(x);
    this.y.jump(y);
    this.z.jump(z);
  }
  step(dt: number, cfg: SpringCfg) {
    this.x.step(dt, cfg);
    this.y.step(dt, cfg);
    this.z.step(dt, cfg);
  }
  dist() {
    return Math.hypot(this.x.x - this.x.target, this.y.x - this.y.target, this.z.x - this.z.target);
  }
}

/** Projection d'élan d'Apple (décélération exponentielle, comme le scroll). */
export function project(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
