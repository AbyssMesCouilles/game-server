import * as THREE from "three";
import {audio} from "../audio.js";
import MX from "../../../shared/modes.js";
  /** Lave : surface qui monte, lueur, braises. */
export function updateLava(dt) {
    const st = this.room.state; if (st.mode !== "lava") return;
    if (!this.lavaMesh) {
      const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
      g.fillStyle = "#c81e0a"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 140; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, Math.random() < 0.5 ? "rgba(255,220,90,0.95)" : "rgba(255,140,30,0.9)"); gr.addColorStop(1, "rgba(200,30,10,0)"); g.fillStyle = gr; for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.save(); g.translate(dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } }
      for (let i = 0; i < 40; i++) { g.strokeStyle = "rgba(60,8,4,0.55)"; g.lineWidth = 2 + Math.random() * 3; g.beginPath(); let x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } // croûtes sombres
      const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; const half = (this.world?.map?.half || 60) + 30; tex.repeat.set(half / 6, half / 6);
      this.lavaMesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xffffff }));
      this.lavaMesh.renderOrder = -1; this.scene.add(this.lavaMesh); this.lavaY = st.lava;
    }
    this.lavaY += (st.lava - this.lavaY) * Math.min(1, dt * 2); const m = this.lavaMesh, t = performance.now() / 1000;
    const lb = MX.LAVA.base?.[st.map] || 0; m.position.y = this.lavaY; m.visible = this.lavaY > lb - 0.29; m.material.map.offset.set(t * 0.012, t * 0.008); m.material.color.setScalar(0.85 + 0.15 * Math.sin(t * 1.3));
    this.emberT = (this.emberT || 0) - dt;
    if (m.visible && this.emberT <= 0) { this.emberT = 0.08; const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 14; this.fx.sparks(new THREE.Vector3(this.pos.x + Math.cos(a) * r, this.lavaY + 0.1, this.pos.z + Math.sin(a) * r), 2, 0xffa040, 2.5); }
    if (!this.dead && this.pos.y < this.lavaY + 0.4 && m.visible) { this.lavaSnd = (this.lavaSnd || 0) - dt; if (this.lavaSnd <= 0) { this.lavaSnd = 0.6; audio.play("burn", { vol: 0.35 }); } }
  }
