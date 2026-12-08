import * as THREE from "three";
import { createCar } from "./vehicles.js";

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
      this.speed += accelerating * 17 * dt;
      this.speed -= braking * 23 * dt;
      if (!accelerating && !braking) this.speed *= Math.pow(0.985, dt * 60);
      this.speed = THREE.MathUtils.clamp(this.speed, -9, 34);
      if (handbrake) this.speed *= Math.pow(0.94, dt * 60);
      const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const steerStrength = THREE.MathUtils.clamp(Math.abs(this.speed) / 8, 0, 1);
      this.mesh.rotation.y += steer * 1.8 * steerStrength * dt * Math.sign(this.speed || 1);
      const forward = new THREE.Vector3(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      this.mesh.position.addScaledVector(forward, this.speed * dt);
      this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x, -118, 118);
      this.mesh.position.z = THREE.MathUtils.clamp(this.mesh.position.z, -118, 118);
      for (const wheel of wheels) wheel.rotation.x += this.speed * dt / 0.39;
    },
    reset() {
      this.mesh.position.set(0, 0, 12);
      this.mesh.rotation.y = Math.PI;
      this.speed = 0;
    }
  };
}
