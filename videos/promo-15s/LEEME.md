# Promo vertical 15 s (1080×1920, 30 fps, sin audio)

`promo_villanueva_15s.mp4` se genera con HyperFrames desde `index.html`, usando los clips de `mascota/` y el logo de `marca/` sin modificarlos.

```
npm install
npm run check     # textos desbordados, contraste
npm run render -- --variables '{"numero":"TU NÚMERO"}'
```

Sin `--variables`, el cierre muestra `[NÚMERO]`. Caben hasta 16 caracteres (p. ej. `+52 000 000 0000`).

`check` marca como tapados algunos textos junto a la mascota porque no puede leer la transparencia del webm; confírmalo viendo cuadros del MP4.
