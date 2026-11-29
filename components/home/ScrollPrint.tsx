"use client";
import { useEffect, useRef, useState } from "react";
import type { Font } from "opentype.js";
import { assetSrc } from "@/lib/assets";
import { FONT_FILES, fontFor } from "@/components/demo3d/style-meta";
import { useUnslop } from "./Unslop";

const TEXT = "Olivia";
const STYLE = "outline" as const;
const LAYER_MM = 0.2;

/**
 * Idea 5 of the Design Lab previews: scroll, and the printer lays the
 * keychain down one layer at a time.
 *
 * The keychain is the real one the designer builds (components/demo3d), cut
 * by a clipping plane at the height the scroll has reached; the nozzle rides
 * that plane. three.js loads only when the switch is on.
 */
export default function ScrollPrint() {
  const on = useUnslop(5);
  if (!on) return null;
  return <ScrollPrintScene />;
}

function ScrollPrintScene() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [layer, setLayer] = useState({ at: 0, of: 1 });

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const [THREE, opentype, { buildStyle }] = await Promise.all([
        import("three"),
        import("opentype.js"),
        import("@/components/demo3d/styles"),
      ]);
      const bytes = await (await fetch(assetSrc(`/fonts/${FONT_FILES[fontFor(STYLE, TEXT)]}.ttf`))).arrayBuffer();
      const font = opentype.parse(bytes) as Font;
      const el = host.current;
      if (disposed || !el) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      renderer.setSize(el.clientWidth, el.clientHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.localClippingEnabled = true;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 1, 3000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x3a5a48, 2.4));
      const key = new THREE.DirectionalLight(0xffffff, 3);
      key.position.set(-60, 90, 140);
      scene.add(key);

      const cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
      const mat1 = new THREE.MeshStandardMaterial({ color: "#e8915a", roughness: 0.45, clippingPlanes: [cut], side: THREE.DoubleSide });
      const mat2 = new THREE.MeshStandardMaterial({ color: "#1d1f1e", roughness: 0.5, clippingPlanes: [cut], side: THREE.DoubleSide });
      const group = new THREE.Group();
      for (const part of buildStyle(STYLE, font, TEXT)) group.add(new THREE.Mesh(part.geometry, part.slot === 1 ? mat1 : mat2));
      const box = new THREE.Box3().setFromObject(group);
      const c = box.getCenter(new THREE.Vector3());
      group.position.set(-c.x, -c.y, -box.min.z);
      scene.add(group);
      const size = box.getSize(new THREE.Vector3());
      const height = size.z;
      const layers = Math.max(1, Math.round(height / LAYER_MM));

      // The bed under it, and the nozzle above the current layer.
      const bed = new THREE.Mesh(
        new THREE.PlaneGeometry(size.x * 1.6, size.y * 2.2),
        new THREE.MeshStandardMaterial({ color: "#2b3a33", roughness: 0.75, metalness: 0.1 }),
      );
      bed.position.z = -0.05;
      scene.add(bed);
      const nozzle = new THREE.Group();
      const tip = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 24), new THREE.MeshStandardMaterial({ color: "#c9a227", metalness: 0.8, roughness: 0.3 }));
      tip.rotation.x = -Math.PI / 2; // point down at the bed
      tip.position.z = 2.5;
      const block = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 6), new THREE.MeshStandardMaterial({ color: "#2a2d2c", roughness: 0.6 }));
      block.position.z = 8;
      nozzle.add(tip, block);
      scene.add(nozzle);

      const span = Math.max(size.x, size.y * 1.6);
      const d = span * 1.7;
      camera.position.set(-d * 0.25, -d * 0.62, d * 0.62);
      camera.up.set(0, 0, 1);
      camera.lookAt(0, 0, height / 2);

      let progress = 0;
      const readScroll = () => {
        const s = section.current;
        if (!s) return;
        const r = s.getBoundingClientRect();
        const travel = r.height - window.innerHeight;
        progress = Math.min(1, Math.max(0, -r.top / Math.max(1, travel)));
      };
      readScroll();
      let raf = 0;
      let shown = -1;
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        readScroll();
        const at = Math.round(progress * layers);
        cut.constant = (at / layers) * height + 0.001;
        if (at !== shown) { shown = at; setLayer({ at, of: layers }); }
        // The nozzle sweeps across the part while it is printing, and parks when done.
        const printing = at > 0 && at < layers;
        nozzle.position.set(printing ? Math.sin(t / 180) * size.x * 0.45 : size.x * 0.6, printing ? Math.cos(t / 260) * size.y * 0.35 : 0, cut.constant);
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(loop);
      const ro = new ResizeObserver(() => {
        renderer.setSize(el.clientWidth, el.clientHeight);
        camera.aspect = el.clientWidth / el.clientHeight;
        camera.updateProjectionMatrix();
      });
      ro.observe(el);
      cleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); };
    })();
    return () => { disposed = true; cleanup(); };
  }, []);

  const done = layer.at >= layer.of;
  return (
    <section ref={section} className="relative" style={{ height: "260vh" }} aria-label="ההדפסה, שכבה אחר שכבה">
      <div className="sticky top-0 h-[100svh] flex flex-col items-center justify-center px-5 text-center">
        <h2 className="text-3xl md:text-5xl font-black text-ink-50">{done ? "מוכן. עם השם שלך." : "גוללים — והוא מודפס."}</h2>
        <p className="mt-2 text-ink-300 text-sm md:text-base">ככה נולד מחזיק מפתחות אצלנו: שכבה של 0.2 מ״מ, ועוד אחת, ועוד אחת.</p>
        <div ref={host} className="mt-4 w-full max-w-3xl aspect-[4/3] md:aspect-[16/10]" />
        <div className="font-mono text-sm text-ink-300" dir="ltr">
          layer {layer.at}/{layer.of} · {(layer.at * LAYER_MM).toFixed(1)}mm
        </div>
        {done && (
          <a href="/configurator?product=name_keychain" className="mt-4 inline-flex items-center h-12 px-6 rounded-xl bg-flame text-white font-bold hover:bg-flame-600">
            לעצב מחזיק עם השם שלך
          </a>
        )}
      </div>
    </section>
  );
}
