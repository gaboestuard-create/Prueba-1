# Notas del repositorio

- `mascota/` contiene la mascota animada del Laboratorio Clínico Villanueva (sprites en video con fondo transparente).
  Para cualquier video de la marca, lee `mascota/LEEME.md`: ahí está el catálogo de clips, cómo pegarlos en un video y
  cómo regenerarlos. Los clips ya renderizados están en `mascota/salida/`.
- `marca/` tiene el logo (original y sin fondo), el lema y los colores de la marca; ver `marca/LEEME.md`.
- `video/` es el proyecto Remotion del promo vertical de 15 s (`src/Promo.tsx`; número de WhatsApp en la constante
  `WHATSAPP`). `cd video && npm i && npm run render` → `video/salida/villanueva_promo_15s.mp4`.
