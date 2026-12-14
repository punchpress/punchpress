import type { InstancePresenceRecord } from "@punchpress/punch-schema";

type Point = NonNullable<InstancePresenceRecord["cursor"]>;
type Kind = InstancePresenceRecord["kind"];

const degrees = (radians: number) => (radians * 180) / Math.PI;
const heading = (x: number, y: number) => degrees(Math.atan2(x, -y));
const shortestTurn = (from: number, to: number) => {
  const radians = ((to - from) * Math.PI) / 180;
  return degrees(Math.atan2(Math.sin(radians), Math.cos(radians)));
};
const limit = (value: number, max: number) =>
  Math.max(-max, Math.min(max, value));

const trajectory = (
  origin: Point,
  velocity: Point,
  angle: number,
  target: Point,
  zoom: number,
  kind: Kind
) => {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  const agent = kind === "agent";
  const pixels = distance * zoom;
  const duration = agent ? 0.26 + 0.00122 * Math.min(285, pixels) : 0.08;
  const bend = agent
    ? Math.sign(dx || 1) * 0.14 * Math.min(distance, 218 / zoom)
    : 0;
  const speed = Math.hypot(velocity.x, velocity.y);
  const carry = Math.min(duration, (distance * 0.62) / (speed || 1));
  const turn = shortestTurn(
    angle,
    heading(dx, dy) + degrees(Math.atan2(32 * bend, 6 * distance))
  );
  const turnTime =
    agent && speed * zoom < 1 ? 0.18 + (0.19 * Math.abs(turn)) / 180 : 0;
  return {
    angle,
    turn,
    turnTime,
    duration,
    origin,
    target,
    dx,
    dy,
    carryX: velocity.x * carry,
    carryY: velocity.y * carry,
    bendX: (-dy * bend) / distance,
    bendY: (dx * bend) / distance,
  };
};

const sample = (path: ReturnType<typeof trajectory>, elapsed: number) => {
  const { origin, dx, dy, carryX, carryY, bendX, bendY, turnTime, duration } =
    path;
  const turn = turnTime ? Math.min(1, elapsed / turnTime) : 1;
  const travel = elapsed - turnTime * (turn - turn ** 3 / 3);
  const u = Math.min(1, travel / duration);
  const v = 1 - u;
  const progress = u * u * (3 - 2 * u);
  const carry = u * v * v;
  const arc = 16 * (u * v) ** 2;
  const tangentX =
    6 * u * dx + (1 - 3 * u) * carryX + 32 * u * (1 - 2 * u) * bendX;
  const tangentY =
    6 * u * dy + (1 - 3 * u) * carryY + 32 * u * (1 - 2 * u) * bendY;
  const rate = (v * turn * turn) / duration;
  const departure = path.angle + path.turn;
  const tangent =
    Math.hypot(tangentX, tangentY) > 0.00001
      ? heading(tangentX, tangentY)
      : departure;
  const aim =
    path.angle +
    path.turn * turn * turn * (3 - 2 * turn) +
    shortestTurn(departure, tangent);
  return {
    aim,
    progress: u,
    velocity: { x: tangentX * rate, y: tangentY * rate },
    point:
      u === 1
        ? path.target
        : {
            x: origin.x + dx * progress + carryX * carry + bendX * arc,
            y: origin.y + dy * progress + carryY * carry + bendY * arc,
          },
  };
};

export class CursorGlide {
  point: Point;
  angle = -28;
  labelShift = 0;
  press = 0;

  private velocity = { x: 0, y: 0 };
  private angularSpeed = 0;
  private lastAim = this.angle;
  private path: ReturnType<typeof trajectory> | null = null;
  private elapsed = 0;
  private arrived = false;

  constructor(point: Point) {
    this.point = point;
  }

  move(target: Point, zoom: number, kind: Kind) {
    if (target.x === this.point.x && target.y === this.point.y) {
      this.path = null;
      this.velocity = { x: 0, y: 0 };
      this.angularSpeed = 0;
      this.lastAim = this.angle;
      this.press = 0;
      this.labelShift = 0;
      return;
    }
    this.path = trajectory(
      this.point,
      this.velocity,
      this.angle,
      target,
      zoom,
      kind
    );
    this.elapsed = 0;
    this.arrived = false;
  }

  private steer(aim: number, dt: number, agent: boolean) {
    const rate = shortestTurn(this.lastAim, aim) / dt;
    const error = shortestTurn(this.angle, aim);
    this.lastAim = aim;
    const follow = rate + ((error - rate * dt) * (1 - Math.exp(-dt * 28))) / dt;
    const demand = limit(follow, agent ? 840 : 1280);
    this.angularSpeed += limit(
      demand - this.angularSpeed,
      (agent ? 10800 : 19000) * dt
    );
    this.angle += this.angularSpeed * dt;
  }

  private step(dt: number, zoom: number, agent: boolean) {
    if (!this.path) return;
    this.elapsed += dt;
    const { aim, progress, point, velocity } = sample(this.path, this.elapsed);
    this.point = point;
    this.velocity = velocity;
    this.steer(aim, dt, agent);
    const shift = -Math.tanh((velocity.x * zoom) / 323) * 7;
    this.labelShift += (shift - this.labelShift) * (1 - Math.exp(-dt * 11));
    if (progress > 0.93 && !this.arrived && agent) {
      this.press = 1;
      this.arrived = true;
    }
    this.press *= Math.exp(-dt * 10);
    if (
      progress === 1 &&
      this.press < 0.005 &&
      Math.abs(this.labelShift) < 0.05 &&
      Math.abs(shortestTurn(this.angle, aim)) < 0.05 &&
      Math.abs(this.angularSpeed) < 1
    ) {
      this.path = null;
      this.press = 0;
      this.labelShift = 0;
      this.angularSpeed = 0;
    }
  }

  advance(seconds: number, zoom: number, kind: Kind) {
    const steps = Math.ceil(seconds * 120);
    for (let i = 0; i < steps; i++) {
      this.step(seconds / steps, zoom, kind === "agent");
    }
    return this.path !== null;
  }
}
