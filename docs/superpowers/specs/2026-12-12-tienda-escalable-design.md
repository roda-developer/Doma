# DOMA — tienda escalable y auditoría de confianza

Fecha: 2026-12-12 · Aprobado por Giuli en el chat.

## Por qué

DOMA es una marca que recién lanza (hoy 3 productos: cera, cepillo y kit). El tema tiene que servir igual con 30 productos: cada producto lleva su propio contenido, y nada del tema debe nombrar o buscar un producto en particular. El objetivo de cada pantalla es generar confianza y llevar a la compra. La dueña va a pagar a influencers para que hagan videos con el producto: esos videos reemplazan el «How to use» del home.

Los precios de la vista previa son de prueba (demo para la clienta).

## Objetivos

1. **Contenido por producto** en metafields del producto (namespace `doma`), no en la plantilla. Una sola plantilla `product.json` para todos.
2. **Cómo se usa por producto:** texto y video opcionales de ESE producto, con un interruptor para mostrar u ocultar el video sin borrarlo.
3. **Videos de gente usando el producto** en el home: sección nueva con bloques (video, @ de la creadora, link y producto que usa, con agregar al carrito).
4. **Auditoría de confianza** como campos opcionales: envío y devoluciones, logos de pago reales, cuotas (Afterpay/Shop Pay) si la tienda las tiene, tiempo de respuesta, foto de la fundadora, beneficio del newsletter, lugar para reseñas (app Judge.me).
5. **Nada hardcodeado a un producto:** ni búsquedas por título («wax», «kit»), ni handles fijos, ni el monto del envío gratis escrito a mano.

## No objetivos / anti-objetivos

- No inventar datos: plazos, ingredientes, reseñas, descuentos o cuotas aparecen solo si la dueña los carga o si Shopify los tiene activados. Campo vacío = esa parte no se muestra.
- No instalar apps ni crear metafields en la tienda: eso lo hacen Giuli/Facu en el admin (pasos en el README).
- No tocar el «Save» del kit (lo arregló Facu).

## Enfoques considerados

- **A. Metafields del producto + secciones (elegido).** La dueña carga todo en la ficha del producto; los videos de influencers se cargan como bloques de una sección del home desde el editor del tema. Simple de cargar y escala con los productos.
- **B. Una plantilla por producto.** Es lo que hay hoy (product, product.brush, product.kit). No escala: cada producto nuevo pide una plantilla y copiar contenido.
- **C. Videos como metaobjetos** (cargados en un solo lugar y cada producto muestra los suyos). Más escalable pero más pesado de cargar para la dueña. Queda para más adelante; la sección del home se arma de forma que se pueda migrar.

## Diseño

### Metafields de producto (`doma.*`)

| Clave | Tipo | Uso |
|---|---|---|
| `cutout` | archivo (imagen) | recorte en el panel de color (ya existe) |
| `tagline` | texto de una línea | bajada bajo el nombre y en tarjetas (ya existe) |
| `size` | texto de una línea | «50 g stick», junto al precio |
| `highlights` | lista de textos de una línea | «Why you'll love it» |
| `how_to` | texto enriquecido | cómo se usa |
| `how_to_video` | archivo (video) | video de cómo se usa |
| `how_to_video_on` | verdadero/falso | vacío o verdadero = se muestra; falso = se oculta |
| `ingredients` | texto de varias líneas | pliegue «Ingredients» |
| `upsell` | referencia a producto | oferta bajo el botón |
| `upsell_title` | texto de una línea | título de la oferta |
| `panel_color`, `star_color` | color | colores del panel |

Si un metafield falta, se usa el valor de la sección (cuando tiene sentido global, como colores o la oferta por defecto) o la parte no se muestra.

### Ajustes globales del tema (`settings_schema.json`)

Envío gratis desde (centavos, ya usado por el carrito), texto de envío, texto de devoluciones, tiempo de respuesta, mostrar logos de pago. El anuncio y la línea de confianza toman el monto del ajuste en vez de «A$60» escrito.

### Secciones

- `main-product`: lee los metafields; pliegues de ingredientes y de envío/devoluciones (ajustes globales + links a las políticas de la tienda); logos de pago (`shop.enabled_payment_types`); cuotas con `form | payment_terms`; bloques `@app` para reseñas.
- `product-how-to` (nueva): video y texto del producto; no renderiza nada si no hay contenido.
- `ugc-videos` (nueva, home): reels verticales en silencio y en loop que se reproducen solo a la vista (y se pausan fuera); tocar activa el sonido; debajo, @ de la creadora y el producto con agregar al carrito. Sin bloques no se muestra.
- `page.how-to`: lista el cómo se usa de cada producto que lo tenga.
- `hero`: producto elegido en el editor o el primero de la tienda; sin búsquedas por título.
- `bundle`: producto elegido o el primero con la etiqueta `kit`; se oculta en la página del propio kit.
- `about`: bloque opcional de fundadora (foto, nombre, una línea). `contact`: tiempo de respuesta opcional. `footer`: beneficio opcional del newsletter.
- Se borran `product.brush.json` y `product.kit.json`.

### Vista previa local

`tools/render.mjs` carga datos de muestra para los metafields nuevos, marcados como muestra, para poder ver cada parte.

## Queda a criterio del que construye

Nombres de clases, textos por defecto de las etiquetas del editor, orden exacto de los pliegues y el diseño fino de la sección de videos, siguiendo el estilo actual del tema.
