# Biomápolis 3D — Ciudad Climática de Cuatro Biomas en Three.js

Proyecto 3D interactivo desarrollado **100 % en Three.js modular** (ES Modules + Vite) para el curso **Computación Gráfica 2026-II – Unidad II**.

**Enlace en vivo (GitHub Pages):** https://ronalperales721.github.io/biomapolis-3d/

---

## Descripción

**Biomápolis 3D** representa una ciudad circular de radio `50 u` inspirada en *Zootopia*, dividida mediante muros climáticos monumentales en cruz y un anillo perimetral en **cuatro biomas** con relieve, texturas PBR locales, paletas cromáticas, iluminación y clima propios:

1. **Distrito Tundra Helada (`−X, −Z`):** terreno nevado, lago congelado agrietado y reflectante, iglú geodésico, invernadero con antena polar, cabañas con chimeneas humeantes, bosque instanciado de pinos nevados, témpanos cristalinos y nevada activa.
2. **Distrito Desierto Cálido (`+X, −Z`):** dunas esculpidas, pirámide escalonada de arenisca, ciudadela de adobe con toldos y cúpulas, oasis turquesa con juncos y palmeras arqueadas, cactus instanciados y polvo eólico.
3. **Distrito Selva Tropical (`−X, +Z`):** cascada con bruma ascendente desde las tuberías del núcleo central hacia un río serpentino turquesa, árboles gigantes instanciados, casas-árbol con puentes colgantes, lianas en `TubeGeometry`, rocas musgosas, flores exóticas, lluvia fina y luciérnagas nocturnas.
4. **Distrito Valle Seco Otoñal (`+X, +Z`):** suelo ocre con hojarasca, sendero empedrado con bancas y cercas rústicas, cabañas con humo animado, bosque instanciado de arces en tonos carmesí/naranja/ámbar, molino de viento con aspas giratorias y hojas cayendo.

En el origen `(0, 0, 0)` se eleva la **Torre Central de Control Climático** con anillos giroscópicos y núcleo pulsante con *Bloom*, rodeada por un **Monorriel Elevado Circular** (`R = 39 u`) que atraviesa los arcos iluminados de los cuatro muros y permite viajar en primera persona (`[5]`).

## Controles de la interfaz

| Control / Tecla | Acción |
| --- | --- |
| **Ratón (arrastrar izq. / der. / rueda)** | Orbitar, desplazar (pan) y hacer zoom suave |
| **Clic sobre cualquier bioma o hito** | Resalta el objeto y abre la ficha informativa (`Raycaster`) |
| **`0` / `Esc` / `R`** | Vista panorámica general (sale del modo monorriel) |
| **`1` / `2` / `3` / `4`** | Enfoque animado a Tundra, Desierto, Selva o Valle Otoñal |
| **`5`** | Cámara en primera persona a bordo del Monorriel |
| **`L`** | Alterna suavemente Día → Atardecer → Noche |
| **`Espacio`** | Pausa o reanuda las animaciones |
| **`H`** | Muestra u oculta los *helpers* técnicos (`AxesHelper` y frustum de sombras) |

## Estructura del proyecto

```text
├── index.html                    # Lienzo WebGL y HUD compacto
├── package.json                  # Dependencias: three y vite
├── vite.config.js                # Configuración con base relativa y chunk three-vendor
├── styles/main.css               # Estilos del panel lateral y ficha Raycaster
├── public/textures/              # 27 texturas PBR locales (tundra, desert, jungle, autumn, walls)
├── src/
│   ├── main.js                   # Punto de entrada y bucle con THREE.Clock
│   ├── core/                     # scene.js, camera.js, renderer.js, lights.js
│   ├── utils/                    # mathNoise.js, textureManager.js, geometryHelpers.js
│   ├── structures/               # platformBase.js, climateWalls.js, centralHub.js, monorail.js
│   ├── biomes/                   # tundraBiome.js, desertBiome.js, jungleBiome.js, autumnBiome.js
│   ├── effects/                  # weatherParticles.js, waterAnimation.js, skyCycle.js, postProcessing.js, ambientAudio.js
│   └── interaction/              # controls.js, raycaster.js, uiPanel.js
└── .github/workflows/deploy.yml  # Despliegue automático a GitHub Pages
```

## Ejecución local

```bash
npm install
npm run dev
```
