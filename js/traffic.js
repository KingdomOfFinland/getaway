import * as THREE from "three";

// Traffic lights + AI traffic for Greyford.
// Roads are a grid: x-lines at multiples of ROAD_SPACING (cars travel along z)
// and z-lines at multiples of ROAD_SPACING (cars travel along x). Right-hand
// traffic, one lane each way, signals at every intersection.

const ROAD_SPACING = 400;
const ROAD_WIDTH = 18;
const HALF_W = 4000;
const HALF_D = 3000;
const LANE = 4.5;                          // lane centre offset from the road centreline
const EDGE = ROAD_WIDTH / 2;               // intersection box half-size
const STOP_DIST = EDGE + 2 + 2.2;          // car-centre distance from the junction centre when stopped at the line
const MAX_IX = Math.floor(HALF_W / ROAD_SPACING);
const MAX_IZ = Math.floor(HALF_D / ROAD_SPACING);

const CYCLE = 30;                          // seconds: 11 green, 2 yellow, 2 all-red, then the other axis
const GREEN = 0, YELLOW = 1, RED = 2;

const TARGET_CARS = 130;
const SPAWN_MIN = 240;
const SPAWN_MAX = 780;
const DESPAWN_RADIUS = 780;
const ACCEL = 3.2;
const BRAKE = 9;
const CAR_LENGTH = 4.6;
const VEHICLE_STYLES = [
  { name: "sedan", width: 1.00, length: 1.00, height: 1.00, cabin: 1.00 },
  { name: "hatchback", width: 0.96, length: 0.88, height: 1.02, cabin: 0.96 },
  { name: "suv", width: 1.08, length: 1.04, height: 1.22, cabin: 1.08 },
  { name: "van", width: 1.10, length: 1.16, height: 1.16, cabin: 1.18 }
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Signal state for cars travelling on `axis` (0 = along z, 1 = along x).
export function lightState(ix, iz, axis, t) {
  const offset = (((ix * 53 + iz * 97) % CYCLE) + CYCLE) % CYCLE;
  let u = (t + offset) % CYCLE;
  if (axis === 1) u = (u + CYCLE / 2) % CYCLE;
  return u < 11 ? GREEN : u < 13 ? YELLOW : RED;
}

function lanePos(axis, line, sign, s, out) {
  const lc = line * ROAD_SPACING;
  if (axis === 0) { out.x = lc - sign * LANE; out.z = s; }
  else { out.x = s; out.z = lc + sign * LANE; }
  return out;
}

export function createTraffic(scene, player) {
  // ------------------------------------------------------------------ signals
  const poleCount = (2 * MAX_IX + 1) * (2 * MAX_IZ + 1) * 4;
  const poles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.35, 7.6, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x2c3338, roughness: 0.8 }), poleCount);
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.9, 2.4, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x14181b, roughness: 0.7 }), poleCount);
  const lamps = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.55, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xffffff }), poleCount * 3);
  lamps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(poleCount * 9), 3);

  const LIT = [new THREE.Color(0xff3a2a), new THREE.Color(0xffc734), new THREE.Color(0x30e070)];
  const DIM = [new THREE.Color(0x2e1c1b), new THREE.Color(0x2e2a16), new THREE.Color(0x14281b)];
  const dummy = new THREE.Object3D();
  const signalHeads = [];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let n = 0;
  for (let ix = -MAX_IX; ix <= MAX_IX; ix++) {
    for (let iz = -MAX_IZ; iz <= MAX_IZ; iz++) {
      for (const [dx, dz] of dirs) {
        const cx = ix * ROAD_SPACING, cz = iz * ROAD_SPACING;
        const rx = -dz, rz = dx; // right of the travel direction
        const px = cx - dx * (EDGE + 2) + rx * (EDGE + 1.5);
        const pz = cz - dz * (EDGE + 2) + rz * (EDGE + 1.5);
        const yaw = Math.atan2(-dx, -dz); // head faces the approaching traffic
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(px, 3.8, pz);
        dummy.updateMatrix();
        poles.setMatrixAt(n, dummy.matrix);
        dummy.rotation.set(0, yaw, 0);
        dummy.position.set(px, 6.8, pz);
        dummy.updateMatrix();
        heads.setMatrixAt(n, dummy.matrix);
        const fx = Math.sin(yaw) * 0.5, fz = Math.cos(yaw) * 0.5;
        [0.75, 0, -0.75].forEach((dy, k) => {
          dummy.position.set(px + fx, 6.8 + dy, pz + fz);
          dummy.updateMatrix();
          lamps.setMatrixAt(n * 3 + k, dummy.matrix);
        });
        signalHeads.push({ index: n, ix, iz, axis: dx !== 0 ? 1 : 0, state: -1 });
        n++;
      }
    }
  }
  for (const mesh of [poles, heads, lamps]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  scene.add(poles, heads, lamps);

  function refreshSignals(t) {
    let changed = false;
    for (const h of signalHeads) {
      const st = lightState(h.ix, h.iz, h.axis, t);
      if (st === h.state) continue;
      h.state = st;
      for (let k = 0; k < 3; k++) {
        // lamp 0 = red (top), 1 = yellow, 2 = green
        const lit = (k === 0 && st === RED) || (k === 1 && st === YELLOW) || (k === 2 && st === GREEN);
        lamps.setColorAt(h.index * 3 + k, lit ? LIT[k] : DIM[k]);
      }
      changed = true;
    }
    if (changed) lamps.instanceColor.needsUpdate = true;
  }

  // --------------------------------------------------------------- car meshes
  const maxCars = TARGET_CARS + 20;
  const mk = (geo, count, mat) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.frustumCulled = false;
    m.castShadow = false;
    m.count = 0;
    scene.add(m);
    return m;
  };
  const bodies = mk(new THREE.BoxGeometry(2.0, 0.65, 4.4), maxCars,
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.25, roughness: 0.4 }));
  bodies.castShadow = true;
  const cabins = mk(new THREE.BoxGeometry(1.7, 0.6, 2.3), maxCars,
    new THREE.MeshStandardMaterial({ color: 0x24333d, metalness: 0.1, roughness: 0.25 }));
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels = mk(wheelGeo, maxCars * 4, new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.95 }));
  const lights = mk(new THREE.BoxGeometry(0.5, 0.2, 0.08), maxCars * 4, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  for (const m of [bodies, lights]) {
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
  }
  const PAINT = [0xb9c0c4, 0x2f3a46, 0x8a2b2b, 0x3c5c80, 0xd8d3c4, 0x1c1f22, 0x56705a, 0xa57c3a, 0x6c4a73, 0xc9c9c9];
  const HEAD_COLOR = new THREE.Color(0xfff0c8);
  const TAIL_ON = new THREE.Color(0xff2a20);
  const TAIL_OFF = new THREE.Color(0x70130f);

  // ------------------------------------------------------------------- cars
  const cars = [];
  const tmp = { x: 0, z: 0 };
  let time = 0;
  let signalTimer = 0;

  function trySpawn(px, pz, inner = SPAWN_MIN) {
    const ang = Math.random() * Math.PI * 2;
    const r = inner + Math.random() * (SPAWN_MAX - inner);
    const qx = px + Math.cos(ang) * r, qz = pz + Math.sin(ang) * r;
    const axis = Math.random() < 0.5 ? 0 : 1;
    const sign = Math.random() < 0.5 ? -1 : 1;
    let line, s;
    if (axis === 0) { line = clamp(Math.round(qx / ROAD_SPACING), -MAX_IX, MAX_IX); s = clamp(qz, -2900, 2900); }
    else { line = clamp(Math.round(qz / ROAD_SPACING), -MAX_IZ, MAX_IZ); s = clamp(qx, -3900, 3900); }
    if (Math.abs(s - Math.round(s / ROAD_SPACING) * ROAD_SPACING) < 30) return false;
    lanePos(axis, line, sign, s, tmp);
    if (Math.hypot(tmp.x - px, tmp.z - pz) < Math.max(30, inner - 40)) return false;
    for (const o of cars) {
      if (!o.turning && o.axis === axis && o.line === line && o.sign === sign && Math.abs(o.s - s) < 20) return false;
    }
    const cruise = 11 + Math.random() * 5;
    const style = VEHICLE_STYLES[Math.floor(Math.random() * VEHICLE_STYLES.length)];
    cars.push({
      axis, line, sign, s, speed: cruise * 0.8, cruise, style,
      color: new THREE.Color(PAINT[Math.floor(Math.random() * PAINT.length)]),
      scale: 0.86 + Math.random() * 0.32,
      planKey: null, plan: "S", turning: null, braking: false,
      x: tmp.x, z: tmp.z, ry: 0, hitCooldown: 0
    });
    placeOnLane(cars[cars.length - 1]);
    return true;
  }

  function placeOnLane(car) {
    lanePos(car.axis, car.line, car.sign, car.s, tmp);
    car.x = tmp.x; car.z = tmp.z;
    car.ry = car.axis === 0 ? (car.sign > 0 ? 0 : Math.PI) : (car.sign > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  function choosePlan(car, ix, iz) {
    const options = [];
    const a = car.axis, sg = car.sign;
    const straightOk = a === 0 ? (iz + sg >= -MAX_IZ && iz + sg <= MAX_IZ)
                               : (ix + sg >= -MAX_IX && ix + sg <= MAX_IX);
    // Exit sign after a right turn is -sg for axis 0, +sg for axis 1 (left is the opposite).
    const rightSign = a === 0 ? -sg : sg;
    const leftSign = -rightSign;
    const okExit = s2 => a === 0 ? (ix + s2 >= -MAX_IX && ix + s2 <= MAX_IX)
                                 : (iz + s2 >= -MAX_IZ && iz + s2 <= MAX_IZ);
    if (straightOk) options.push(["S", 0.62]);
    if (okExit(rightSign)) options.push(["R", 0.24]);
    if (okExit(leftSign)) options.push(["L", 0.14]);
    if (!options.length) return "S";
    let total = 0;
    for (const o of options) total += o[1];
    let roll = Math.random() * total;
    for (const o of options) { roll -= o[1]; if (roll <= 0) return o[0]; }
    return options[0][0];
  }

  function startTurn(car, centre) {
    const rightTurn = car.plan === "R";
    const exitAxis = 1 - car.axis;
    const rightSign = car.axis === 0 ? -car.sign : car.sign;
    const exitSign = rightTurn ? rightSign : -rightSign;
    const exitLine = Math.round(centre / ROAD_SPACING);
    const otherCentre = car.line * ROAD_SPACING;
    const p0 = lanePos(car.axis, car.line, car.sign, centre - car.sign * EDGE, { x: 0, z: 0 });
    const p2 = lanePos(exitAxis, exitLine, exitSign, otherCentre + exitSign * EDGE, { x: 0, z: 0 });
    const p1 = car.axis === 0 ? { x: p0.x, z: p2.z } : { x: p2.x, z: p0.z };
    const len = (2 * Math.hypot(p2.x - p0.x, p2.z - p0.z) +
                 Math.hypot(p1.x - p0.x, p1.z - p0.z) + Math.hypot(p2.x - p1.x, p2.z - p1.z)) / 3;
    car.turning = { p0, p1, p2, t: 0, len, exitAxis, exitSign, exitLine, otherCentre };
  }

  function updateCar(car, dt) {
    car.hitCooldown = Math.max(0, car.hitCooldown - dt);
    const heading = { x: Math.sin(car.ry), z: Math.cos(car.ry) };
    let vt = car.cruise;

    if (car.turning) {
      vt = 6.5;
      // Give way to traffic already in the lane being joined, and to other turners that are further along.
      const T = car.turning;
      if (T.t > 0.45) {
        const exitS = T.otherCentre + T.exitSign * EDGE;
        for (const o of cars) {
          if (o === car) continue;
          if (o.turning) {
            const U = o.turning;
            if (U.exitAxis !== T.exitAxis || U.exitLine !== T.exitLine || U.exitSign !== T.exitSign) continue;
            if (U.t > T.t || (U.t === T.t && cars.indexOf(o) < cars.indexOf(car))) { vt = 0; break; }
            continue;
          }
          if (o.axis !== T.exitAxis || o.line !== T.exitLine || o.sign !== T.exitSign) continue;
          const ahead = (o.s - exitS) * T.exitSign;
          if ((ahead > -6 && ahead < 14) || (ahead <= -6 && ahead > -24 && o.speed > 1.5)) { vt = 0; break; }
        }
      }
    } else {
      // Next intersection ahead of this car.
      const c = car.sign > 0 ? (Math.floor((car.s + 0.001) / ROAD_SPACING) + 1) * ROAD_SPACING
                             : (Math.ceil((car.s - 0.001) / ROAD_SPACING) - 1) * ROAD_SPACING;
      const ci = Math.round(c / ROAD_SPACING);
      const ix = car.axis === 0 ? car.line : ci;
      const iz = car.axis === 0 ? ci : car.line;
      const valid = ix >= -MAX_IX && ix <= MAX_IX && iz >= -MAX_IZ && iz <= MAX_IZ;
      const dist = (c - car.s) * car.sign;
      const key = ix + "," + iz;
      if (valid && car.planKey !== key && dist < 90) {
        car.planKey = key;
        car.plan = choosePlan(car, ix, iz);
      }

      if (valid) {
        const gap = dist - STOP_DIST;
        if (gap > -1.5) {
          const st = lightState(ix, iz, car.axis, time);
          const stopSpeed = Math.sqrt(2 * 4 * Math.max(gap, 0));
          if (st === RED) vt = Math.min(vt, stopSpeed);
          else if (st === YELLOW && car.speed * car.speed / 14 < gap) vt = Math.min(vt, stopSpeed);
          // Left turns yield to oncoming traffic.
          if (car.plan === "L" && gap < 3) {
            for (const o of cars) {
              if (o.turning || o.axis !== car.axis || o.line !== car.line || o.sign === car.sign) continue;
              const od = (c - o.s) * o.sign;
              if (od > -6 && od < 45 && o.speed > 1.5) { vt = 0; break; }
            }
          }
        }
        if (car.plan !== "S" && dist <= EDGE + 0.5 && dist >= 0) startTurn(car, c);
      }

      // Follow the car ahead in the same lane.
      for (const o of cars) {
        if (o === car) continue;
        let os;
        if (o.turning) {
          // A car turning out of this lane is still ahead of us until it clears the junction.
          if (o.axis !== car.axis || o.line !== car.line || o.sign !== car.sign || o.turning.t > 0.5) continue;
          os = o.s + o.sign * o.turning.t * o.turning.len;
        } else {
          if (o.axis !== car.axis || o.line !== car.line || o.sign !== car.sign) continue;
          os = o.s;
        }
        const g = (os - car.s) * car.sign - CAR_LENGTH;
        if (g > -0.5 && g < 40) vt = Math.min(vt, g < 3.5 ? 0 : o.speed + (g - 3.5) * 0.7);
      }
    }

    // Brake for the player's car if it is right in front.
    const dx = player.mesh.position.x - car.x, dz = player.mesh.position.z - car.z;
    const fd = dx * heading.x + dz * heading.z;
    const ld = Math.abs(dx * heading.z - dz * heading.x);
    if (fd > 0 && fd < 24 && ld < 2.8) vt = Math.min(vt, Math.max(0, (fd - 6.5) * 0.6));

    const prev = car.speed;
    if (car.speed < vt) car.speed = Math.min(vt, car.speed + ACCEL * dt);
    else car.speed = Math.max(vt, car.speed - BRAKE * dt);
    car.braking = car.speed < prev - 0.02 || car.speed < 0.3;

    if (car.turning) {
      const T = car.turning;
      T.t += car.speed * dt / T.len;
      if (T.t >= 1) {
        const exitS = T.otherCentre + T.exitSign * EDGE;
        const blocked = cars.some(o => o !== car && !o.turning && o.axis === T.exitAxis &&
          o.line === T.exitLine && o.sign === T.exitSign && Math.abs(o.s - exitS) < 5.5);
        if (blocked) { T.t = 0.995; car.speed = 0; }
      }
      if (T.t >= 1) {
        car.axis = T.exitAxis; car.line = T.exitLine; car.sign = T.exitSign;
        car.s = T.otherCentre + T.exitSign * EDGE;
        car.turning = null;
        car.planKey = null;
        placeOnLane(car);
      } else {
        const t = T.t, u = 1 - t;
        car.x = u * u * T.p0.x + 2 * u * t * T.p1.x + t * t * T.p2.x;
        car.z = u * u * T.p0.z + 2 * u * t * T.p1.z + t * t * T.p2.z;
        const tx = 2 * u * (T.p1.x - T.p0.x) + 2 * t * (T.p2.x - T.p1.x);
        const tz = 2 * u * (T.p1.z - T.p0.z) + 2 * t * (T.p2.z - T.p1.z);
        car.ry = Math.atan2(tx, tz);
      }
    } else {
      car.s += car.sign * car.speed * dt;
      placeOnLane(car);
    }
  }

  function collideWithPlayer(car) {
    const p = player.mesh.position;
    const dx = p.x - car.x, dz = p.z - car.z;
    if (dx * dx + dz * dz > 49) return false;
    const pr = player.mesh.rotation.y;
    const pf = { x: Math.sin(pr), z: Math.cos(pr) };
    const cf = { x: Math.sin(car.ry), z: Math.cos(car.ry) };
    let best = null;
    for (const a of [-1.3, 1.3]) {
      for (const b of [-1.3, 1.3]) {
        const ax = car.x + cf.x * a, az = car.z + cf.z * a;
        const bx = p.x + pf.x * b, bz = p.z + pf.z * b;
        const d = Math.hypot(bx - ax, bz - az);
        if (d < 2.2 && (!best || d < best.d)) best = { d, nx: (bx - ax) / (d || 1), nz: (bz - az) / (d || 1) };
      }
    }
    if (!best) return false;
    p.x += best.nx * (2.2 - best.d);
    p.z += best.nz * (2.2 - best.d);
    const closing = -(pf.x * best.nx + pf.z * best.nz) * player.speed;
    if (closing > 0) player.speed *= 0.35;
    car.speed = Math.max(car.speed * 0.5, 0);
    if (car.hitCooldown > 0) return false;
    car.hitCooldown = 1;
    return closing > 3 || Math.abs(player.speed) > 5;
  }

  function writeCar(i, car) {
    const s = Math.sin(car.ry), c = Math.cos(car.ry);
    const style = car.style;
    const put = (mesh, idx, lx, y, lz, sx = 1, sy = 1, sz = 1) => {
      dummy.position.set(car.x + (c * lx * style.width + s * lz * style.length) * car.scale, y * style.height * car.scale, car.z + (-s * lx * style.width + c * lz * style.length) * car.scale);
      dummy.rotation.set(0, car.ry, 0);
      dummy.scale.set(style.width * car.scale * sx, style.height * car.scale * sy, style.length * car.scale * sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    };
    put(bodies, i, 0, 0.72, 0);
    bodies.setColorAt(i, car.color);
    put(cabins, i, 0, 1.35 * style.cabin, -0.25, 0.85, 1, 0.85);
    const axleZ = 1.4 * style.length;
    const wheelX = 1.0 * style.width;
    for (let w = 0; w < 4; w++) {
      const wx = (w % 2 === 0 ? -1 : 1) * wheelX;
      const wz = w < 2 ? axleZ : -axleZ;
      put(wheels, i * 4 + w, wx, 0.38, wz);
    }
    const frontZ = 2.2 * style.length;
    const rearZ = -2.2 * style.length;
    put(lights, i * 4, -0.65, 0.85, frontZ);
    put(lights, i * 4 + 1, 0.65, 0.85, frontZ);
    put(lights, i * 4 + 2, -0.65, 0.85, rearZ);
    put(lights, i * 4 + 3, 0.65, 0.85, rearZ);
    lights.setColorAt(i * 4, HEAD_COLOR);
    lights.setColorAt(i * 4 + 1, HEAD_COLOR);
    const tail = car.braking ? TAIL_ON : TAIL_OFF;
    lights.setColorAt(i * 4 + 2, tail);
    lights.setColorAt(i * 4 + 3, tail);
  }

  function update(dt) {
    time += dt;
    signalTimer -= dt;
    if (signalTimer <= 0) { refreshSignals(time); signalTimer = 0.25; }

    const px = player.mesh.position.x, pz = player.mesh.position.z;
    let crash = false;
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i];
      updateCar(car, dt);
      const far = Math.hypot(car.x - px, car.z - pz) > DESPAWN_RADIUS;
      const edge = !car.turning && (car.axis === 0 ? Math.abs(car.s) > 2985 : Math.abs(car.s) > 3985);
      if (far || edge) { cars.splice(i, 1); continue; }
      if (collideWithPlayer(car)) crash = true;
    }
    for (let tries = 0; cars.length < TARGET_CARS && tries < 6; tries++) trySpawn(px, pz);

    cars.forEach((car, i) => writeCar(i, car));
    bodies.count = cabins.count = cars.length;
    wheels.count = lights.count = cars.length * 4;
    for (const m of [bodies, cabins, wheels, lights]) m.instanceMatrix.needsUpdate = true;
    bodies.instanceColor.needsUpdate = true;
    lights.instanceColor.needsUpdate = true;
    return crash;
  }

  // Start with a populated city around the spawn point.
  for (let i = 0; i < 600 && cars.length < TARGET_CARS; i++) {
    trySpawn(player.mesh.position.x, player.mesh.position.z, 60);
  }
  refreshSignals(0);
  signalTimer = 0.25;

  return { update, cars, get time() { return time; } };
}
