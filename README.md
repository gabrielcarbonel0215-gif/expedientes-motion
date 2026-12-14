# Expedientes Judiciales — Motion Studio Edition

Rediseño integral con enfoque **Motion Graphics / Kinetic Broadcast Studio** para el gestor de expedientes judiciales del Estudio Jurídico **Ñiquen Sandoval**.

Mantiene **100 % de compatibilidad** con la nube actual (Cloudflare Worker + D1, Google Drive Apps Script, Asistente Jurídico IA, importación segura desde Excel, detección de duplicados, respaldos completos JSON y control de perfiles/roles).

## Novedades de diseño y movimiento

- **Estética Motion Studio (Dark por defecto + Light toggle):** Superficies oscuras de alto contraste con acentos eléctrico-cobalto y cian, tipografía editorial (`Space Grotesk` + `Plus Jakarta Sans` + `JetBrains Mono`) y selector de tema persistente en `localStorage`.
- **Escenario cinético en bienvenida (`#welcomeMotionCanvas`):** Red de nodos y curvas Bezier animadas con parallax suave al cursor (se pausa automáticamente al salir de la pestaña o con `prefers-reduced-motion`).
- **Transición de cortina diagonal (`#kineticCurtain`):** Barrido direccional GSAP al entrar o salir de un encargado.
- **Tarjetas magnéticas con spotlight 3D:** Inclinación física ligera, halo radial dinámico al puntero y anillo orbital alrededor de cada avatar.
- **Cascada de filas y KPIs odómetro:** Números animados al filtrar o sincronizar y entrada escalonada en tabla y tarjetas móviles.
- **Retroalimentación táctica al copiar:** Partícula flotante y destello cian eléctrico al copiar cualquier campo (claramente diferenciado del verde esmeralda usado en **Patrocinado**).

## Estructura modular

- `index.html` — Estructura principal, cabecera cinética y modales.
- `css/tokens.css`, `css/motion.css`, `css/welcome.css`, `css/workspace.css`, `css/modals.css` — Tokens Dark/Light, motor visual y estilos modulares.
- `js/motion.js` — Orquestador GSAP 3.12.5, canvas ambient, inclinación magnética, odómetros KPI y partículas de copiado.
- `js/api-storage.js`, `js/api-drive.js`, `js/api.js` — Sincronización con Cloudflare D1 (`outbox` offline-first), Google Drive y endpoint `/api/ai/chat`.
- `js/ui-avatars.js`, `js/ui-modals.js`, `js/ui.js` — Renderizado de avatares, tabla, actuaciones y toasts con barra de progreso.
- `js/state.js`, `js/avatar-studio.js`, `js/actuaciones.js`, `js/expediente-modal.js`, `js/import-backup.js`, `js/ai-assistant.js`, `js/app.js` — Estado reactivo y flujos de aplicación.

## Uso local y despliegue

1. Servir con cualquier servidor estático para habilitar módulos ES:
   ```bash
   python -m http.server 8787
   ```
2. Abrir `http://localhost:8787` en el navegador.
3. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch (`main` / `/root`)**.
