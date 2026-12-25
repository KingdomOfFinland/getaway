import * as THREE from "three";
import { createCar } from "./vehicles.js";

const WORLD_HALF_WIDTH = 4000;
const WORLD_HALF_DEPTH = 3000;
const WORLD_EDGE_MARGIN = 20;

export function createPlayer(scene) {
  const car = createCar(0x416b91);
  car.position.set(0, 0, 12);
  car.rotation.y = Math.PI;
  scene.add(car);

  const wheels = car.userData.wheels;

  return {
    mesh: car,
    speed: 0,
    update(dt, input) {
      const accelerating = input.forward ? 1 : 0;
      const braking = input.backward ? 1 : 0;
      const handbrake = input.handbrake ? 1 : 0;
      const speed = Math.abs(this.speed);
      const engineForce = 8.5 * THREE.MathUtils.clamp(1 - speed / 95, 0.28, 1);
      this.speed += accelerating * engineForce * dt;
      this.speed -= braking * (this.speed >= 0 ? 14 : 8) * dt;
      if (!accelerating && !braking) {
        const rollingDrag = 0.45 + speed * 0.018;
        this.speed = Math.sign(this.speed) * Math.max(0, speed - rollingDrag * dt);
      }
      // Aerodynamic drag becomes noticeable at motorway speeds.
      this.speed -= Math.sign(this.speed) * speed * speed * 0.0011 * dt;
      this.speed = THREE.MathUtils.clamp(this.speed, -12, 67);
      if (handbrake) this.speed *= Math.pow(0.90, dt * 60);
      const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const speedSteer = THREE.MathUtils.clamp(speed / 10, 0, 1);
      const highSpeedStability = THREE.MathUtils.clamp(1 - speed / 100, 0.42, 1);
      this.mesh.rotation.y += steer * 0.82 * speedSteer * highSpeedStability * dt * Math.sign(this.speed || 1);
      const forward = new THREE.Vector3(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      this.mesh.position.addScaledVector(forward, this.speed * dt);

      // Keep the car inside the expanded 8 km × 6 km world.
      this.mesh.position.x = THREE.MathUtils.clamp(
        this.mesh.position.x,
        -WORLD_HALF_WIDTH + WORLD_EDGE_MARGIN,
        WORLD_HALF_WIDTH - WORLD_EDGE_MARGIN
      );
      this.mesh.position.z = THREE.MathUtils.clamp(
        this.mesh.position.z,
        -WORLD_HALF_DEPTH + WORLD_EDGE_MARGIN,
        WORLD_HALF_DEPTH - WORLD_EDGE_MARGIN
      );

      for (const wheel of wheels) wheel.rotation.x += this.speed * dt / 0.39;
    },
    reset() {
      this.mesh.position.set(0, 0, 12);
      this.mesh.rotation.y = Math.PI;
      this.speed = 0;
    }
  };
}
