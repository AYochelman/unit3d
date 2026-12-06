"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Font } from "opentype.js";
import { assetSrc } from "@/lib/assets";
import { fmtILS } from "@/lib/format";
import { useLivePricer } from "@/lib/live-price";
import { CONFIG_PRODUCT_BY_ID } from "@/lib/products";
import Icon from "@/components/ui/Icon";
import { FONT_FILES, STYLES, fontFor, shownText, type FontId } from "@/components/demo3d/style-meta";

const STYLE = "outline" as const;
const FIRST = "Olivia";
const PRINT_MS = 3800;
const LAYER_MM = 0.2;

type Api = { print: (text: string) => Promise<void> };

/**
 * "כותבים שם — ורואים אותו מודפס" (owner's pick, 30.11), in place of the
 * still picture of the name keychain.
 *
 * The keychain is the real one the designer builds (components/demo3d). When
 * the section comes into view it prints itself, layer by layer, under a
 * moving nozzle; the visitor can type a name and print that one, and the
 * button takes the name straight into the designer. three.js loads only when
 * the section is about to be seen; until then, and if WebGL is missing, the
 * still picture stands in.
 */
export default function NameKeychainPrint() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [printed, setPrinted] = useState(FIRST);
  const [layer, setLayer] = useState({ at: 0, of: 1 });

  const p = CONFIG_PRODUCT_BY_ID.name_keychain;
  const priceOf = useLivePricer();
  const price = priceOf({ id: "cfg-name_keychain", price: p.basePrice, grams: p.grams, hours: p.hours, material: p.material });
  const colours = STYLES.find((s) => s.id === STYLE)!;

  // Load the 3D only when the section is close.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      try {
        const [THREE, opentype, { buildStyle }] = await Promise.all([
          import("three"),
          import("opentype.js"),
          import("@/components/demo3d/styles"),
        ]);
        const fonts = new Map<FontId, Promise<Font>>();
        const font = (id: FontId) => {
          let f = fonts.get(id);
          if (!f) {
            f = fetch(assetSrc(`/fonts/${FONT_FILES[id]}.ttf`)).then((r) => r.arrayBuffer()).then((b) => opentype.parse(b) as Font);
            fonts.set(id, f);
          }
          return f;
        };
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
        camera.up.set(0, 0, 1);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x3a5a48, 2.4));
        const key = new THREE.DirectionalLight(0xffffff, 3);
        key.position.set(-60, 90, 140);
        scene.add(key);

        const cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
        const mat1 = new THREE.MeshStandardMaterial({ color: colours.ink, roughness: 0.45, clippingPlanes: [cut], side: THREE.DoubleSide });
        const mat2 = new THREE.MeshStandardMaterial({ color: colours.base, roughness: 0.5, clippingPlanes: [cut], side: THREE.DoubleSide });
        const group = new THREE.Group();
        scene.add(group);
        const bed = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#2b3a33", roughness: 0.75, metalness: 0.1 }));
        bed.position.z = -0.05;
        scene.add(bed);
        const nozzle = new THREE.Group();
        const tip = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 24), new THREE.MeshStandardMaterial({ color: "#c9a227", metalness: 0.8, roughness: 0.3 }));
        tip.rotation.x = -Math.PI / 2;
        tip.position.z = 2.5;
        const block = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 6), new THREE.MeshStandardMaterial({ color: "#2a2d2c", roughness: 0.6 }));
        block.position.z = 8;
        nozzle.add(tip, block);
        scene.add(nozzle);

        let size = new THREE.Vector3(60, 20, 4);
        let layers = 1;
        let start = 0;
        const print = async (text: string) => {
          const f = await font(fontFor(STYLE, shownText(text)));
          if (disposed) return;
          group.children.forEach((m) => (m as InstanceType<typeof THREE.Mesh>).geometry.dispose());
          group.clear();
          for (const part of buildStyle(STYLE, f, text)) group.add(new THREE.Mesh(part.geometry, part.slot === 1 ? mat1 : mat2));
          group.position.set(0, 0, 0);
          const box = new THREE.Box3().setFromObject(group);
          const c = box.getCenter(new THREE.Vector3());
          group.position.set(-c.x, -c.y, -box.min.z);
          size = box.getSize(new THREE.Vector3());
          layers = Math.max(1, Math.round(size.z / LAYER_MM));
          bed.scale.set(size.x * 6, size.y * 12, 1);
          const span = Math.max(size.x, size.y * 1.6);
          const d = span * 1.75;
          camera.position.set(-d * 0.25, -d * 0.62, d * 0.62);
          camera.lookAt(0, 0, size.z / 2);
          start = performance.now();
          setPrinted(text);
          setReady(true);
        };
        api.current = { print };

        let raf = 0;
        let shown = -1;
        const loop = (t: number) => {
          raf = requestAnimationFrame(loop);
          const k = start ? Math.min(1, (t - start) / PRINT_MS) : 0;
          const at = Math.round(k * layers);
          cut.constant = (at / layers) * size.z + 0.001;
          if (at !== shown) { shown = at; setLayer({ at, of: layers }); }
          const printing = k > 0 && k < 1;
          nozzle.position.set(
            printing ? Math.sin(t / 170) * size.x * 0.45 : size.x * 0.62,
            printing ? Math.cos(t / 240) * size.y * 0.35 : 0,
            cut.constant,
          );
          // Done: a slow turn, so it reads as a finished object.
          group.rotation.z = k >= 1 ? Math.sin((t - start - PRINT_MS) / 1800) * 0.18 : 0;
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(loop);
        const ro = new ResizeObserver(() => {
          renderer.setSize(el.clientWidth, el.clientHeight);
          camera.aspect = el.clientWidth / el.clientHeight;
          camera.updateProjectionMatrix();
        });
        ro.observe(el);
        cleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); api.current = null; };
        await print(FIRST);
      } catch {
        if (!disposed) setFailed(true);
      }
    })();
    return () => { disposed = true; cleanup(); };
    // colours are constant for the one style used here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near]);

  const done = ready && layer.at >= layer.of;
  const submit = () => {
    const t = name.trim().slice(0, 16);
    if (t) void api.current?.print(t);
  };
  const orderHref = `/configurator?product=name_keychain&name=${encodeURIComponent(printed)}`;

  return (
    <section ref={section} className="max-w-7xl mx-auto px-6 md:px-10 py-14 md:py-20">
      <div className="grid md:grid-cols-2 items-center gap-6 md:gap-10 rounded-3xl border border-ink-800 bg-[radial-gradient(circle_at_30%_40%,#123a26,#06150e_70%)] p-6 md:p-10">
        <div className="order-2 md:order-1">
          <div className="text-xs font-semibold text-flame mb-3">מחזיק עם שם · תלת-מימד</div>
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tightest leading-heading mb-3">
            כותבים שם.
            <br />
            <span className="text-flame">רואים אותו מודפס.</span>
          </h2>
          <p className="text-ink-300 md:text-lg max-w-md mb-5">
            ככה זה נראה אצלנו על המדפסת: שכבה של 0.2 מ״מ, ועוד אחת, עד שהשם שלך מוכן.
          </p>
          <form
            className="flex gap-2 max-w-md"
            onSubmit={(e) => { e.preventDefault(); submit(); }}
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 16))}
              placeholder="מה השם שלך?"
              aria-label="השם על המחזיק"
              className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-ink-900 border border-ink-700 text-ink-50 placeholder:text-ink-500 focus:border-flame outline-none"
            />
            <button type="submit" disabled={!name.trim() || !ready} className="h-12 px-5 rounded-xl border border-flame text-flame font-semibold hover:bg-flame/10 transition-colors disabled:opacity-40 whitespace-nowrap">
              הדפיסו לי
            </button>
          </form>
          <Link
            href={orderHref}
            className="mt-3 inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-flame-600 text-white font-semibold hover:bg-flame transition-colors"
          >
            {price > 0 ? <>להזמין את &quot;{printed}&quot; · <bdi dir="ltr">{fmtILS(price)}</bdi></> : "לעצב עם השם שלך"}
            <Icon name="arrowLeft" size={16} />
          </Link>
          <p className="mt-2 text-xs text-ink-500">5 סטיילים ועד שני צבעים במעצב.</p>
        </div>

        <div className="order-1 md:order-2 relative aspect-[5/4] max-w-md w-full mx-auto">
          {(!ready || failed) && (
            <Image src={assetSrc("/img/products/name-keychain-3d.webp")} alt="מחזיק מפתחות עם שם בתלת-מימד" fill sizes="(max-width: 768px) 90vw, 448px" className="object-contain" unoptimized />
          )}
          <div ref={host} className={ready && !failed ? "absolute inset-0" : "absolute inset-0 opacity-0"} aria-hidden />
          {ready && !failed && (
            <div className="absolute bottom-1 inset-x-0 text-center font-mono text-xs text-ink-300 tabular-nums">
              {done ? "הודפס" : <>שכבה <bdi dir="ltr">{layer.at}/{layer.of}</bdi></>} · <bdi dir="ltr">{(layer.at * LAYER_MM).toFixed(1)}mm</bdi>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
