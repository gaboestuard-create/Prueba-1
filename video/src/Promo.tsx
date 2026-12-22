import React from 'react';
import {
  AbsoluteFill, Img, Loop, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Montserrat';

const {fontFamily} = loadFont('normal', {weights: ['700', '800', '900'], subsets: ['latin', 'latin-ext']});

// Colores de marca (marca/LEEME.md)
const NARANJA = '#D74E17';
const AZUL = '#1B6092';
const GRIS = '#525252';
const VERDE_WA = '#1FAF54';

// Cámbialo por el número real antes de publicar.
const WHATSAPP = '[NÚMERO]';

const ENTRADA = 18; // frames del clip <pose>_entrada (0.6 s)
const IDLE = 60; // frames del clip <pose>_idle (2 s)

// Escenas: [inicio, duración] en frames (30 fps, 450 en total)
const ESCENAS = {
  gancho: [0, 66],
  experiencia: [66, 78],
  rayosx: [144, 84],
  horario: [228, 84],
  ubicacion: [312, 72],
  cierre: [384, 66],
} as const;

const Mascota: React.FC<{pose: string; dur: number; x?: number; flip?: boolean}> = ({pose, dur, x = 0, flip}) => (
  // Clip 1080×1620 al 75 %: la figura ocupa y≈995–1915 del cuadro.
  <AbsoluteFill style={{top: 1920 - 1215 + 20, left: 135 + x, width: 810, height: 1215, transform: flip ? 'scaleX(-1)' : undefined}}>
    <Sequence durationInFrames={ENTRADA}>
      <OffthreadVideo src={staticFile(`${pose}_entrada.webm`)} transparent muted style={{width: '100%'}} />
    </Sequence>
    <Sequence from={ENTRADA} durationInFrames={dur - ENTRADA}>
      <Loop durationInFrames={IDLE}>
        <OffthreadVideo src={staticFile(`${pose}_idle.webm`)} transparent muted style={{width: '100%'}} />
      </Loop>
    </Sequence>
  </AbsoluteFill>
);

// Aparece con resorte y escapa hacia arriba al final de la escena (salvo el cierre).
const Pop: React.FC<{delay?: number; dur: number; salida?: boolean; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0, dur, salida = true, children, style,
}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - delay, fps, config: {damping: 12, stiffness: 180, mass: 0.6}});
  const out = salida ? interpolate(f, [dur - 7, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  return (
    <div style={{
      opacity: Math.min(s * 1.5, 1) * (1 - out),
      transform: `translateY(${(1 - s) * 80 - out * 120}px) scale(${0.7 + 0.3 * s})`,
      ...style,
    }}>{children}</div>
  );
};

const Etiqueta: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = NARANJA}) => (
  <div style={{
    display: 'inline-block', background: color, color: 'white', fontWeight: 800, fontSize: 52,
    letterSpacing: 4, padding: '14px 36px', borderRadius: 60, textTransform: 'uppercase',
  }}>{children}</div>
);

const Texto: React.FC<{children: React.ReactNode; size: number; color?: string; style?: React.CSSProperties}> = ({
  children, size, color = AZUL, style,
}) => <div style={{fontSize: size, fontWeight: 900, color, lineHeight: 1.02, letterSpacing: -2, ...style}}>{children}</div>;

// Bloque de texto en la zona superior (y 150–960), lejos de la mascota y de la interfaz de Reels/TikTok.
const Zona: React.FC<{children: React.ReactNode; align?: 'center' | 'left'}> = ({children, align = 'center'}) => (
  <AbsoluteFill style={{
    top: 150, height: 810, padding: '0 70px', display: 'flex', flexDirection: 'column',
    justifyContent: 'center', alignItems: align === 'center' ? 'center' : 'flex-start', textAlign: align, gap: 26,
  }}>{children}</AbsoluteFill>
);

// Franjas diagonales naranja/azul como en las esquinas del logo.
const Franjas: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 14}});
  const deriva = Math.sin(f / 25) * 12;
  const franja = (color: string, top: number, w: number, h: number, dx: number) => (
    <div style={{position: 'absolute', top, left: dx, width: w, height: h, background: color, transform: 'rotate(-14deg)', transformOrigin: 'left top'}} />
  );
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', inset: 0, transform: `translateX(${(s - 1) * 900 + deriva}px)`}}>
        {franja(NARANJA, 40, 760, 70, -120)}
        {franja(AZUL, 120, 560, 34, -120)}
      </div>
      <div style={{position: 'absolute', inset: 0, transform: `translateX(${(1 - s) * 900 - deriva}px)`}}>
        {franja(AZUL, 1830, 900, 46, 520)}
        {franja(NARANJA, 1890, 900, 80, 460)}
      </div>
    </AbsoluteFill>
  );
};

const Contador: React.FC = () => {
  const f = useCurrentFrame();
  const n = Math.round(interpolate(f, [6, 30], [1, 15], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  return <span>{n}</span>;
};

const Pin: React.FC = () => {
  const f = useCurrentFrame();
  const y = -Math.abs(Math.sin(f / 8)) * 24;
  return (
    <svg width="130" height="170" viewBox="0 0 24 32" style={{transform: `translateY(${y}px)`}}>
      <path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill={NARANJA} />
      <circle cx="12" cy="12" r="4.6" fill="white" />
    </svg>
  );
};

const S: React.FC<{k: keyof typeof ESCENAS; children: (dur: number) => React.ReactNode}> = ({k, children}) => {
  const [from, dur] = ESCENAS[k];
  return <Sequence from={from} durationInFrames={dur}>{children(dur)}</Sequence>;
};

export const Promo: React.FC = () => (
  <AbsoluteFill style={{background: 'white', fontFamily}}>
    <Franjas />

    <S k="gancho">{(d) => (<>
      <Mascota pose="senalando_frente" dur={d} />
      <Zona>
        <Pop dur={d}><Etiqueta>Paraíso, Tabasco</Etiqueta></Pop>
        <Pop dur={d} delay={3}><Texto size={118}>¿Necesitas</Texto></Pop>
        <Pop dur={d} delay={6}><Texto size={150} color={NARANJA}>análisis</Texto></Pop>
        <Pop dur={d} delay={9}><Texto size={150} color={NARANJA}>clínicos?</Texto></Pop>
      </Zona>
    </>)}</S>

    <S k="experiencia">{(d) => (<>
      <Mascota pose="sorprendido" dur={d} />
      <Zona>
        <Pop dur={d}><Texto size={100}>Más de</Texto></Pop>
        <Pop dur={d} delay={3}><Texto size={330} color={NARANJA} style={{lineHeight: 0.9}}><Contador /></Texto></Pop>
        <Pop dur={d} delay={8}><Texto size={96}>años de</Texto></Pop>
        <Pop dur={d} delay={10}><Texto size={96}>experiencia</Texto></Pop>
      </Zona>
    </>)}</S>

    <S k="rayosx">{(d) => (<>
      <Mascota pose="saltando" dur={d} />
      <Zona>
        <Pop dur={d}><Etiqueta color={AZUL}>Servicio</Etiqueta></Pop>
        <Pop dur={d} delay={3}><Texto size={170} color={NARANJA}>Rayos X</Texto></Pop>
        <Pop dur={d} delay={8}><Texto size={140}>a domicilio</Texto></Pop>
      </Zona>
    </>)}</S>

    <S k="horario">{(d) => (<>
      <Mascota pose="dos_pulgares" dur={d} />
      <Zona>
        <Pop dur={d}><Etiqueta>Horario</Etiqueta></Pop>
        <Pop dur={d} delay={3}><Texto size={110}>Lunes a sábado</Texto></Pop>
        <Pop dur={d} delay={8}><Texto size={190} color={NARANJA}>6:30 am</Texto></Pop>
        <Pop dur={d} delay={12}><Texto size={120}>a 12 pm</Texto></Pop>
      </Zona>
    </>)}</S>

    <S k="ubicacion">{(d) => (<>
      <Mascota pose="senalando_lado" dur={d} x={110} />
      <Zona>
        <Pop dur={d}><Pin /></Pop>
        <Pop dur={d} delay={3}><Texto size={100}>Atrás del</Texto></Pop>
        <Pop dur={d} delay={6}><Texto size={130} color={NARANJA}>Colegio</Texto></Pop>
        <Pop dur={d} delay={8}><Texto size={130} color={NARANJA}>Paraíso</Texto></Pop>
        <Pop dur={d} delay={12}><Texto size={60} color={GRIS} style={{letterSpacing: 0, fontWeight: 700}}>Paraíso, Tabasco</Texto></Pop>
      </Zona>
    </>)}</S>

    <S k="cierre">{(d) => (<>
      <Mascota pose="guino_pulgar" dur={d} />
      <Zona>
        <Pop dur={d} salida={false}><Img src={staticFile('logo_sin_fondo_x3.png')} style={{width: 820}} /></Pop>
        <Pop dur={d} salida={false} delay={5}><Texto size={96}>Escríbenos por</Texto></Pop>
        <Pop dur={d} salida={false} delay={8}>
          <div style={{background: VERDE_WA, color: 'white', borderRadius: 80, padding: '22px 60px', textAlign: 'center'}}>
            <div style={{fontSize: 110, fontWeight: 900, lineHeight: 1}}>WhatsApp</div>
            <div style={{fontSize: 84, fontWeight: 800, lineHeight: 1.15}}>{WHATSAPP}</div>
          </div>
        </Pop>
      </Zona>
    </>)}</S>
  </AbsoluteFill>
);
