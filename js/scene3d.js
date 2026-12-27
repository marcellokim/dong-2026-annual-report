// =========================================================
// DONG 2026 — Three.js Fullscreen 3D Engine (6 Scenes)
// =========================================================
import * as THREE from 'three';

export class Scene3DEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.currentChapter = 0;
    this.mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    this.pulseEnergy = 0;
    this.impactEnergy = 0;
    this.celebrateEnergy = 0;
    this.clock = new THREE.Clock();

    this.targetPrimary = new THREE.Color(0x8b5cf6);
    this.targetSecondary = new THREE.Color(0x22d3ee);
    this.targetFog = new THREE.Color(0x05050a);

    this.init();
  }

  init() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05050a, 0.045);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 0.2, 7.6);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    // Lighting
    this.ambient = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(this.ambient);

    this.keyLight = new THREE.PointLight(0x8b5cf6, 18, 28);
    this.keyLight.position.set(4.5, 4, 5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(0x22d3ee, 16, 28);
    this.rimLight.position.set(-4.5, -3.5, 4);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xffffff, 0.65);
    this.fillLight.position.set(0, 5, 6);
    this.scene.add(this.fillLight);

    // Root centerpiece holder
    this.centerGroup = new THREE.Group();
    this.centerGroup.position.set(1.3, 0, 0);
    this.scene.add(this.centerGroup);

    this.chapterGroups = [];
    this.buildChapterScenes();
    this.buildParticles();
    this.buildShockwave();

    // Events
    this.onResize = () => this.handleResize();
    this.onPointerMove = (e) => {
      this.mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      this.mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });

    this.setChapter(0, { primary: 0x8b5cf6, secondary: 0x22d3ee, fog: 0x05050a });
    this.animate();
  }

  buildChapterScenes() {
    // 0: Opening — Iridescent AI-Slop Torus Knot + Orbital Rings
    const g0 = new THREE.Group();
    const knotGeo = new THREE.TorusKnotGeometry(1.45, 0.42, 180, 28, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: 0x9333ea,
      emissive: 0x2e1065,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const knot = new THREE.Mesh(knotGeo, knotMat);
    const haloGeo = new THREE.TorusGeometry(2.65, 0.025, 16, 120);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
    });
    const halo1 = new THREE.Mesh(haloGeo, haloMat);
    halo1.rotation.x = Math.PI * 0.35;
    const halo2 = new THREE.Mesh(haloGeo, haloMat.clone());
    halo2.material.color.setHex(0xf472b6);
    halo2.rotation.y = Math.PI * 0.42;
    halo2.scale.setScalar(1.18);
    g0.add(knot, halo1, halo2);
    this.centerGroup.add(g0);
    this.chapterGroups.push(g0);

    // 1: BMW — Precision Metallic Turbine & Dual Rings
    const g1 = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.18, 28, 120),
      new THREE.MeshStandardMaterial({
        color: 0xd8e6ff,
        metalness: 0.96,
        roughness: 0.16,
      })
    );
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.08, 24, 96),
      new THREE.MeshStandardMaterial({
        color: 0x1c69d4,
        emissive: 0x0a2e66,
        emissiveIntensity: 0.8,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    const coreDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.12, 4),
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        metalness: 0.9,
        roughness: 0.15,
        wireframe: true,
      })
    );
    coreDisc.rotation.x = Math.PI / 2;
    const spokeGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 3.6, 0.08),
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.92,
          roughness: 0.2,
        })
      );
      spoke.rotation.z = (i * Math.PI) / 6;
      spokeGroup.add(spoke);
    }
    g1.add(outerRing, innerRing, coreDisc, spokeGroup);
    g1.visible = false;
    this.centerGroup.add(g1);
    this.chapterGroups.push(g1);

    // 2: F45 — Bio-Hacking Wireframe Pulse Core + Double Helix Rings
    const g2 = new THREE.Group();
    const bioCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.42, 2),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x083344,
        emissiveIntensity: 0.75,
        wireframe: true,
      })
    );
    const heartInner = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.82, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0xa3e635,
        emissive: 0x365314,
        emissiveIntensity: 0.9,
        metalness: 0.5,
        roughness: 0.18,
      })
    );
    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.25, 0.04, 16, 100),
      new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.75 })
    );
    scanRing.rotation.x = Math.PI / 2;
    g2.add(bioCore, heartInner, scanRing);
    g2.userData = { bioCore, heartInner, scanRing };
    g2.visible = false;
    this.centerGroup.add(g2);
    this.chapterGroups.push(g2);

    // 3: Incident — Crimson Alert Fractured Polyhedron
    const g3 = new THREE.Group();
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.85,
      metalness: 0.65,
      roughness: 0.25,
      flatShading: true,
    });
    const corePoly = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), shardMat);
    const cage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.0, 1),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      })
    );
    const shards = [];
    for (let i = 0; i < 14; i++) {
      const shard = new THREE.Mesh(
        new THREE.TetrahedronGeometry(0.28 + (i % 3) * 0.12),
        shardMat.clone()
      );
      const angle = (i / 14) * Math.PI * 2;
      const dist = 1.9 + (i % 2) * 0.45;
      const basePos = new THREE.Vector3(
        Math.cos(angle) * dist,
        Math.sin(angle * 1.7) * 1.2,
        Math.sin(angle) * dist
      );
      shard.position.copy(basePos);
      shard.userData = { basePos, dir: basePos.clone().normalize() };
      shards.push(shard);
      g3.add(shard);
    }
    g3.add(corePoly, cage);
    g3.userData = { corePoly, cage, shards };
    g3.visible = false;
    this.centerGroup.add(g3);
    this.chapterGroups.push(g3);

    // 4: Yulchon — Golden Monolith & Prestige Orbitals
    const g4 = new THREE.Group();
    const monolith = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 3.35, 0.34),
      new THREE.MeshPhysicalMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.42,
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    const goldEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, 3.5, 0.46)),
      new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.75 })
    );
    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.032, 16, 120),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.8 })
    );
    goldRing.rotation.x = Math.PI * 0.42;
    g4.add(monolith, goldEdge, goldRing);
    g4.visible = false;
    this.centerGroup.add(g4);
    this.chapterGroups.push(g4);

    // 5: Finale — Prismatic Gyroscope Constellation
    const g5 = new THREE.Group();
    const colors = [0xa855f7, 0x22d3ee, 0xf472b6];
    colors.forEach((hex, idx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.3 + idx * 0.48, 0.06, 20, 100),
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.2,
        })
      );
      ring.rotation.set(idx * 0.7, idx * 0.9, 0);
      g5.add(ring);
    });
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        emissive: 0xa855f7,
        emissiveIntensity: 0.5,
        metalness: 0.9,
        roughness: 0.08,
      })
    );
    g5.add(gem);
    g5.visible = false;
    this.centerGroup.add(g5);
    this.chapterGroups.push(g5);
  }

  buildParticles() {
    const count = 1200;
    const positions = new Float32Array(count * 3);
    const baseColors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const r = 4.5 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 2.5;

      const mix = Math.random();
      baseColors[i * 3] = mix;
      baseColors[i * 3 + 1] = 0.65 + Math.random() * 0.35;
      baseColors[i * 3 + 2] = 1.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(baseColors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.065,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.particles = new THREE.Points(geo, mat);
    this.scene.add(this.particles);
  }

  buildShockwave() {
    this.shockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.72, 64),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.shockwave.position.set(1.3, 0, 0.5);
    this.scene.add(this.shockwave);
  }

  setChapter(index, theme = null) {
    this.currentChapter = index;
    this.chapterGroups.forEach((group, idx) => {
      group.visible = idx === index;
    });
    if (theme) {
      this.targetPrimary.setHex(theme.primary);
      this.targetSecondary.setHex(theme.secondary);
      this.targetFog.setHex(theme.fog);
    }
    // Slight composition shift: center on Finale, right-biased elsewhere
    this.targetGroupX = index === 5 ? 0 : 1.75;
    this.targetCamZ = index === 4 ? 7.2 : index === 5 ? 8.2 : 7.6;
  }

  pulseOnDanmaku(hexColor) {
    this.pulseEnergy = Math.min(1.4, this.pulseEnergy + 0.55);
    if (hexColor) {
      try {
        this.rimLight.color.set(hexColor);
      } catch {
        // ignore invalid color
      }
    }
  }

  triggerImpact() {
    this.impactEnergy = 1.6;
    this.shockwave.scale.setScalar(0.5);
    this.shockwave.material.opacity = 0.95;
  }

  triggerCelebrate() {
    this.celebrateEnergy = 1.8;
    this.targetSecondary.setHex(0xfde047);
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // Smooth mouse parallax
    this.mouse.x += (this.mouse.tx - this.mouse.x) * 0.05;
    this.mouse.y += (this.mouse.ty - this.mouse.y) * 0.05;

    // Decay reactive energies
    this.pulseEnergy = Math.max(0, this.pulseEnergy - dt * 1.9);
    this.impactEnergy = Math.max(0, this.impactEnergy - dt * 1.45);
    this.celebrateEnergy = Math.max(0, this.celebrateEnergy - dt * 0.9);

    // Smooth color transitions
    this.keyLight.color.lerp(this.targetPrimary, 0.06);
    this.rimLight.color.lerp(this.targetSecondary, 0.05);
    this.scene.fog.color.lerp(this.targetFog, 0.05);

    this.keyLight.intensity = 18 + this.pulseEnergy * 18 + this.celebrateEnergy * 14;
    this.rimLight.intensity = 16 + this.impactEnergy * 24;

    // Group positioning & scale pulse
    const targetX = this.targetGroupX ?? 1.75;
    this.centerGroup.position.x += (targetX - this.centerGroup.position.x) * 0.05;
    this.centerGroup.position.y = Math.sin(t * 0.9) * 0.16;

    const scaleBoost = 1 + this.pulseEnergy * 0.11 + this.impactEnergy * 0.16 + this.celebrateEnergy * 0.08;
    this.centerGroup.scale.setScalar(scaleBoost);

    // Camera drift
    const targetZ = this.targetCamZ ?? 7.6;
    const shakeX = this.impactEnergy > 0.1 ? (Math.random() - 0.5) * this.impactEnergy * 0.35 : 0;
    const shakeY = this.impactEnergy > 0.1 ? (Math.random() - 0.5) * this.impactEnergy * 0.35 : 0;
    this.camera.position.x = this.mouse.x * 0.55 + shakeX;
    this.camera.position.y = -this.mouse.y * 0.35 + 0.15 + shakeY;
    this.camera.position.z += (targetZ - this.camera.position.z) * 0.04;
    this.camera.lookAt(0, 0, 0);

    // Animate active chapter sculpture
    const active = this.chapterGroups[this.currentChapter];
    if (active) {
      if (this.currentChapter === 0) {
        active.rotation.y = t * 0.32;
        active.rotation.x = Math.sin(t * 0.4) * 0.25;
        active.children[1].rotation.z = t * 0.4;
        active.children[2].rotation.x = -t * 0.35;
      } else if (this.currentChapter === 1) {
        active.rotation.y = Math.sin(t * 0.5) * 0.45;
        active.children[3].rotation.z = -t * 0.7;
        active.children[2].rotation.z = t * 0.4;
      } else if (this.currentChapter === 2) {
        const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 5.2)), 6) * 0.18;
        active.userData.heartInner.scale.setScalar(beat);
        active.userData.bioCore.rotation.y = t * 0.45;
        active.userData.bioCore.rotation.x = t * 0.25;
        active.userData.scanRing.position.y = Math.sin(t * 2.2) * 1.4;
      } else if (this.currentChapter === 3) {
        active.userData.corePoly.rotation.y = t * 0.65;
        active.userData.corePoly.rotation.x = t * 0.42;
        active.userData.cage.rotation.y = -t * 0.35;
        active.userData.shards.forEach((s, i) => {
          const push = this.impactEnergy * 1.9 + Math.sin(t * 2 + i) * 0.15;
          s.position.copy(s.userData.basePos).addScaledVector(s.userData.dir, push);
          s.rotation.x += dt * (1.2 + this.impactEnergy * 4);
          s.rotation.y += dt * (0.9 + this.impactEnergy * 3);
        });
      } else if (this.currentChapter === 4) {
        active.rotation.y = t * 0.38 + this.celebrateEnergy * 0.4;
        active.children[2].rotation.z = t * 0.25;
      } else if (this.currentChapter === 5) {
        active.children[0].rotation.x = t * 0.55;
        active.children[1].rotation.y = t * 0.68;
        active.children[2].rotation.z = -t * 0.48;
        active.children[3].rotation.y = t * 1.1;
      }
    }

    // Particles drift
    this.particles.rotation.y = t * (0.04 + this.celebrateEnergy * 0.08);
    this.particles.rotation.x = Math.sin(t * 0.12) * 0.08;
    this.particles.material.opacity = 0.65 + this.pulseEnergy * 0.2 + this.celebrateEnergy * 0.25;

    // Shockwave expansion
    if (this.shockwave.material.opacity > 0.01) {
      this.shockwave.scale.multiplyScalar(1 + dt * 6.5);
      this.shockwave.material.opacity = Math.max(0, this.shockwave.material.opacity - dt * 1.6);
      this.shockwave.position.x = this.centerGroup.position.x;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
