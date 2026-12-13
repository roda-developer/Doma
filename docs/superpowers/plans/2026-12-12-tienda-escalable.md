# Tienda escalable — plan de implementación

> Ejecución inline (la pidió Giuli). Sin tests automáticos en el tema: cada tarea se verifica con `node tools/render.mjs` + Playwright en 390 y 1440 px.

**Goal:** que el tema sirva para cualquier cantidad de productos, con contenido por producto cargado desde Shopify, videos de influencers en el home y los puntos de confianza de la auditoría.

**Architecture:** el contenido de cada producto vive en metafields `doma.*` y se lee directo en Liquid; lo global vive en `settings_schema.json`; los videos de influencers son bloques de una sección del home. Todo campo vacío oculta su parte.

**Tech Stack:** Shopify Online Store 2.0 (Liquid, JSON templates), CSS y JS propios del tema (`assets/doma.css`, `assets/doma.js`), vista previa con liquidjs (`tools/render.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-12-tienda-escalable-design.md`

## Global Constraints

- Se maneja desde Shopify: nada de contenido de un producto en el código ni en las plantillas.
- No inventar datos: sin metafield o ajuste cargado, la parte no se muestra. Los datos de la vista previa son de muestra.
- No tocar el «Save» del kit (Facu). Reutilizar el carrusel `data-reel` de Facu para videos.
- Movimiento: UI < 300 ms, solo transform/opacity; respetar `prefers-reduced-motion`. Sin emojis ni controles nativos a la vista.

## Review Focus

- Producto sin ningún metafield `doma.*`: la página se ve completa y prolija, sin títulos huérfanos ni cajas vacías.
- `how_to_video_on` en falso con video cargado: el video no aparece, el texto sí.
- Sección de videos sin bloques o con un bloque sin video: no rompe ni deja huecos.
- Kit sin etiqueta `kit` ni producto elegido: la oferta se oculta, no muestra otro producto.
- Video fuera de pantalla: pausado (batería y datos en el celu).

---

### Task 1: Producto genérico (main-product + una sola plantilla)
**Files:** `sections/main-product.liquid`, `templates/product.json`, borrar `templates/product.brush.json` y `templates/product.kit.json`, `config/settings_schema.json`, `snippets/payment-icons.liquid` (nuevo).
- Leer `doma.tagline`, `size`, `highlights`, `ingredients`, `upsell`, `upsell_title`, `panel_color`, `star_color` con caída a los ajustes de la sección.
- Pliegue «Shipping & returns» desde ajustes globales `shipping_text`, `returns_text` + links a `shop.shipping_policy` / `shop.refund_policy`.
- Logos de pago (`shop.enabled_payment_types | payment_type_svg_tag`) y `form | payment_terms` dentro de un `form 'product'`.
- Bloques `@app` (reseñas) debajo del precio.
- Línea de envío gratis armada con `settings.free_shipping_cents`.
- Verificar: producto con todos los metafields y producto sin ninguno.

### Task 2: Cómo se usa por producto
**Files:** `sections/product-how-to.liquid` (nuevo), `templates/product.json`.
- Video (`doma.how_to_video`, oculto si `doma.how_to_video_on == false`) + texto (`doma.how_to`). Sin contenido → no renderiza.
- Verificar con y sin video, y con el interruptor apagado.

### Task 3: Videos de gente en el home
**Files:** `sections/ugc-videos.liquid` (nuevo), `assets/doma.css`, `assets/doma.js`, `templates/index.json`.
- Bloques: `video`, `creator`, `creator_url`, `product`. Reels verticales, play solo a la vista, tocar = sonido; producto con agregar al carrito.
- Reemplaza `howto` en el home.

### Task 4: Home y oferta sin productos fijos
**Files:** `sections/hero.liquid`, `sections/bundle.liquid`, `sections/announcement.liquid`.
- Hero: ajuste o primer producto. Bundle: ajuste o primer producto con etiqueta `kit`; oculto en la página del propio kit. Anuncio con el monto del ajuste.

### Task 5: Confianza en páginas
**Files:** `sections/about.liquid`, `sections/contact.liquid`, `sections/footer.liquid`, `templates/page.how-to.json` + sección que lista el cómo se usa de cada producto.
- Fundadora opcional, tiempo de respuesta opcional, beneficio del newsletter opcional.

### Task 6: Vista previa y README
**Files:** `tools/render.mjs`, `README.md`.
- Datos de muestra para los metafields nuevos; README con los metafields a crear en Shopify (clave, tipo) y cómo cargar los videos.
- Recorrido completo 390/1440, consola limpia, sin scroll horizontal.
