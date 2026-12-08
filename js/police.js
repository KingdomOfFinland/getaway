import * as THREE from "three";
import { createCar } from "./vehicles.js";

export function createPolice(scene, player) {
  const car = createCar(0x252b34);
  car.scale.setScalar(0.92);
  scene.add(car);
  let active = false;
  return {
    update(dt, heat) {
      active = heat > 0.25;
      car.visible = active;
      if (!active) return;
      const target = player.mesh.position;
      const behind = new THREE.Vector3(Math.sin(player.mesh.rotation.y), 0, Math.cos(player.mesh.rotation.y));
      const desired = target.clone().addScaledVector(behind, -13);
      car.position.lerp(desired, Math.min(1, dt * 0.65));
      car.position.y = 0;
      car.rotation.y = player.mesh.rotation.y;
    }
  };
}