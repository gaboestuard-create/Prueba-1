# Notas del repositorio

- `mascota/` contiene la mascota animada del Laboratorio Clínico Villanueva (sprites en video con fondo transparente).
  Para cualquier video de la marca, lee `mascota/LEEME.md`: ahí está el catálogo de clips, cómo pegarlos en un video y
  cómo regenerarlos. Los clips ya renderizados están en `mascota/salida/`.
- `marca/` tiene el logo (original y sin fondo), el lema y los colores de la marca; ver `marca/LEEME.md`.
- `futbol/` es un prototipo de fútbol 3D (Three.js por CDN, sin compilar): `sim.js` es la física y la IA, `index.html` dibuja
  y lee controles. Prueba: `node futbol/sim.test.js`.
