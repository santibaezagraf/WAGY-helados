import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { Nunito } from 'next/font/google';
import {
  obtenerListaPreciosPublica,
  formatearPesos,
  linkWhatsApp,
  CONTACTO,
  ENVIOS,
  type TierPrecio,
} from '@/lib/precios-publico';
import { generarPalitos, hayDescuentoPorCantidad, precioUnitarioPara } from './landing-utils';

// Landing pública (sin login): cómo se pide, precios y fotos. El link va en el
// campo "sitio web" del perfil de WhatsApp Business para que el cliente la abra
// desde ahí. Se revalida cada hora: refleja cambios de la lista sin quedar
// pegada a un build.
//
// Diseño "4 · Cómo pedir, paso a paso": bandas de color (azul → celeste →
// blanco → azul) unidas por un chorreado y curvas, con palitos y conos
// flotando en los bordes. Todas las animaciones son CSS puro (sin JS en el
// cliente) y se apagan con `prefers-reduced-motion`.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'WAGY helados 🍦 — Precios',
  description:
    'Somos una empresa familiar que hace helados. Helados de agua y crema, precios por cantidad y envíos.',
};

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800', '900'],
  display: 'swap',
});

// Paleta del manual de marca: azul Pantone 648 C, celeste 311 C, rojo 185 C.
const AZUL = '#122C54';
const CELESTE = '#33C5E6';
const ROJO = '#F01D24';
const BLANCO = '#FFFFFF';

// Cantidad del pedido de ejemplo en el chat del hero.
const CANTIDAD_EJEMPLO = 30;

const FOTOS = [
  { src: '/images/helados-rojos.jpg', alt: 'Helados de agua de frutilla', nombre: 'Frutilla', rot: -3 },
  { src: '/images/helados-verde.jpg', alt: 'Helados de agua de limón', nombre: 'Limón', rot: 2 },
  { src: '/images/helados-violeta.jpg', alt: 'Helados de agua de uva', nombre: 'Uva', rot: -2 },
  { src: '/images/helados-celeste.jpg', alt: 'Helados de crema del cielo', nombre: 'Crema del Cielo', rot: 3 },
  { src: '/images/helados.jpg', alt: 'Plato con helados de todos los sabores', nombre: 'Todos', rot: -2 },
  { src: '/images/helados-2.jpg', alt: 'Helados artesanales WAGY variados', nombre: 'Variados', rot: 2 },
];

// Keyframes y reglas que Tailwind no expresa cómodo. Prefijadas con `wagy-`
// porque el <style> es global aunque viva en esta página.
const ESTILOS = `
@keyframes wagy-flotar{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes wagy-gota{0%{transform:translateY(0);opacity:0}15%,75%{opacity:1}100%{transform:translateY(40px);opacity:0}}
@keyframes wagy-subir{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes wagy-latido{0%{box-shadow:0 0 0 0 rgba(37,211,102,.6)}70%,100%{box-shadow:0 0 0 14px rgba(37,211,102,0)}}
@keyframes wagy-m1{0%,4%{opacity:0;transform:translateY(8px)}9%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
@keyframes wagy-m2{0%,12%{opacity:0}15%,26%{opacity:1}29%,100%{opacity:0}}
@keyframes wagy-m3{0%,28%{opacity:0;transform:translateY(8px)}33%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
@keyframes wagy-m4{0%,48%{opacity:0;transform:translateY(8px)}53%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
@keyframes wagy-puntos{0%,80%,100%{opacity:.25}40%{opacity:1}}
@keyframes wagy-pop{0%,24%,100%{transform:scale(1)}8%{transform:scale(1.18)}16%{transform:scale(1)}}
@keyframes wagy-cinta{to{transform:translateX(-50%)}}
.wagy-pista{animation:wagy-cinta 36s linear infinite}
@media (min-width:768px){.wagy-pista{animation-duration:50s}}
@media (hover:hover){
  .wagy-pista:hover{animation-play-state:paused}
  .wagy-foto{transition:transform .3s ease}
  .wagy-foto:hover{transform:rotate(0deg) scale(1.05)!important}
}
/* Recorta la cinta solo a los costados: la sombra de las fotos sigue hacia
   abajo en vez de cortarse en una línea recta. */
.wagy-cinta{overflow-x:clip;overflow-y:visible}
/* Sombra difusa debajo de la cinta: arranca a media altura de las fotos, toma
   cuerpo debajo de ellas y se apaga justo donde termina la banda blanca (el
   bottom negativo es el padding inferior de la sección), así no llega al azul. */
.wagy-difuminado{position:absolute;left:0;right:0;top:50%;bottom:-52px;z-index:-1;pointer-events:none;
  background:linear-gradient(to bottom,rgba(18,44,84,0) 0%,rgba(18,44,84,.07) 60%,rgba(18,44,84,0) 100%)}
@media (min-width:768px){.wagy-difuminado{bottom:-76px}}
@media (prefers-reduced-motion:reduce){
  .wagy-landing *{animation:none!important;transition:none!important}
  .wagy-escribiendo,.wagy-dup{display:none!important}
  .wagy-cinta{overflow-x:auto!important;overflow-y:hidden!important;padding-bottom:44px!important}
  .wagy-difuminado{display:none!important}
}
`;

// ─── Decoración ────────────────────────────────────────────────────────────────

function Palitos({
  cantidad,
  colores,
  opacidad,
  semilla,
}: {
  cantidad: number;
  colores: readonly string[];
  opacidad: number;
  semilla: number;
}) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]">
      {generarPalitos(cantidad, colores, semilla).map((p, i) => (
        <div
          key={i}
          className="absolute"
          style={{ left: `${p.x}%`, top: `${p.y}%`, transform: `rotate(${p.rot}deg)`, opacity: opacidad }}
        >
          <div style={{ animation: `wagy-flotar ${p.dur}s ease-in-out ${p.delay}s infinite` }}>
            <svg
              viewBox="0 0 34 58"
              fill="none"
              stroke={p.color}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-auto w-[var(--w)] md:w-[calc(var(--w)*1.35)]"
              style={{ '--w': `${p.ancho}px` } as CSSProperties}
            >
              {p.cono ? (
                <>
                  <circle cx="17" cy="15" r="11" />
                  <path d="M7 22l10 32 10-32" />
                  <path d="M11 30l10 7M13 41l7-5" />
                </>
              ) : (
                <>
                  <path d="M5 18C5 9.7 10.4 4 17 4s12 5.7 12 14v22H5z" />
                  <path d="M14 40v12a3 3 0 0 0 6 0V40" />
                  <path d="M12 14v16M22 14v16" />
                </>
              )}
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Curva de transición: el color de la banda anterior "cae" sobre la siguiente. */
function Curva({ color }: { color: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 60"
      preserveAspectRatio="none"
      className="absolute left-0 top-0 block h-[26px] w-full md:h-10"
    >
      <path d="M0,0 H1440 C1080,60 360,60 0,0 Z" fill={color} />
    </svg>
  );
}

/** Chorreado azul sobre la banda celeste, con gotas que caen. */
function Chorreado() {
  const gotas = [
    { left: '20.5%', top: '71%', dur: 3.2, delay: 0.4, w: 'w-2 h-[11px] md:w-2.5 md:h-3.5' },
    { left: '72.8%', top: '83%', dur: 3.8, delay: 1.6, w: 'w-[9px] h-3 md:w-[11px] md:h-[15px]' },
    { left: '46.4%', top: '42%', dur: 4.4, delay: 2.4, w: 'w-[7px] h-2.5 md:w-[9px] md:h-3' },
  ];
  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 390 48"
        preserveAspectRatio="none"
        className="absolute left-0 top-0 block h-12 w-full md:h-16"
      >
        <path
          d="M0,0 H390 V10 C382,10 381,30 372,30 C363,30 364,12 354,12 H304 C294,12 296,46 284,46 C272,46 274,12 262,12 H196 C188,12 189,26 181,26 C173,26 174,12 166,12 H100 C90,12 92,40 80,40 C68,40 70,12 58,12 H32 C24,12 25,22 17,22 C9,22 9,10 0,10 Z"
          fill={AZUL}
        />
      </svg>
      <div aria-hidden className="pointer-events-none absolute left-0 top-0 z-[1] h-12 w-full md:h-16">
        {gotas.map((g) => (
          <span
            key={g.left}
            className={`absolute -translate-x-1/2 ${g.w}`}
            style={{
              left: g.left,
              top: g.top,
              background: AZUL,
              borderRadius: '50% 50% 50% 50% / 40% 40% 60% 60%',
              animation: `wagy-gota ${g.dur}s ease-in ${g.delay}s infinite both`,
            }}
          />
        ))}
      </div>
    </>
  );
}

// ─── Piezas ────────────────────────────────────────────────────────────────────

function IconoWhatsApp() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

function BotonWhatsApp({ className = '' }: { className?: string }) {
  return (
    <a
      href={linkWhatsApp()}
      target="_blank"
      rel="noopener noreferrer"
      className={`items-center gap-2.5 rounded-full bg-[#25D366] px-[30px] text-[17px] font-black text-[#0b2a17] no-underline transition hover:scale-105 md:px-8 md:text-lg ${className}`}
      style={{ minHeight: 54, animation: 'wagy-latido 2.4s ease-out infinite' }}
    >
      <IconoWhatsApp />
      Pedir por WhatsApp
    </a>
  );
}

/** Chat de ejemplo que se "escribe" solo en loop: muestra lo fácil que es pedir. */
function ChatEjemplo({ precioAgua }: { precioAgua: number | null }) {
  const respuesta =
    precioAgua !== null ? (
      <>
        ¡Genial! Son {CANTIDAD_EJEMPLO} helados de agua:{' '}
        <b>{formatearPesos(precioAgua * CANTIDAD_EJEMPLO)}</b>. ¿Pagás en efectivo o por transferencia?
      </>
    ) : (
      <>¡Genial! Anoto {CANTIDAD_EJEMPLO} helados de agua. ¿Pagás en efectivo o por transferencia?</>
    );

  const burbujaCliente =
    'self-end rounded-[14px_14px_4px_14px] bg-[#D3F6C9] px-3 py-2.5 text-[15px] leading-snug text-slate-900 md:rounded-[16px_16px_4px_16px] md:px-3.5 md:text-base';

  return (
    <div className="mx-auto mt-[22px] flex w-full max-w-[420px] flex-col gap-2 rounded-[22px] bg-[#E7F3EE] px-3.5 py-4 text-left shadow-[0_16px_32px_rgba(0,0,0,0.3)] md:mt-0 md:min-h-[260px] md:gap-2.5 md:rounded-[28px] md:px-[18px] md:py-[22px] md:shadow-[0_24px_48px_rgba(0,0,0,0.35)]">
      <div className="hidden items-center gap-2.5 border-b border-[#cfe2d8] pb-2.5 md:flex">
        <span className="flex h-9 w-9 items-center justify-center rounded-full p-1" style={{ background: AZUL }}>
          <Image src="/images/wagy-fondo-transparente.png" alt="" width={28} height={28} />
        </span>
        <div>
          <div className="text-[15px] font-extrabold text-slate-900">WAGY helados</div>
          <div className="text-xs text-slate-600">en línea</div>
        </div>
      </div>
      <div className={`max-w-[78%] ${burbujaCliente}`} style={{ animation: 'wagy-m1 10s ease-out infinite both' }}>
        Hola! Quiero {CANTIDAD_EJEMPLO} de agua de frutilla, paso a retirar
      </div>
      <div className="relative max-w-[82%] self-start">
        <span
          aria-hidden
          className="wagy-escribiendo absolute left-0 top-0 inline-flex gap-[5px] rounded-[14px_14px_14px_4px] bg-white p-3.5"
          style={{ animation: 'wagy-m2 10s infinite both' }}
        >
          {[0, 0.2, 0.4].map((d) => (
            <span
              key={d}
              className="h-[7px] w-[7px] rounded-full bg-slate-500 md:h-2 md:w-2"
              style={{ animation: `wagy-puntos 1s ${d}s infinite` }}
            />
          ))}
        </span>
        <div
          className="rounded-[14px_14px_14px_4px] bg-white px-3 py-2.5 text-[15px] leading-snug text-slate-900 md:rounded-[16px_16px_16px_4px] md:px-3.5 md:text-base"
          style={{ animation: 'wagy-m3 10s ease-out infinite both' }}
        >
          {respuesta}
        </div>
      </div>
      <div className={`max-w-[60%] ${burbujaCliente}`} style={{ animation: 'wagy-m4 10s ease-out infinite both' }}>
        Efectivo
      </div>
    </div>
  );
}

const PASOS = [
  { n: 1, titulo: 'Elegí agua o crema', texto: 'Y los sabores que más te gusten.', color: AZUL, delay: 0 },
  { n: 2, titulo: 'Escribinos por WhatsApp', texto: 'Cuántos querés y cómo pagás.', color: AZUL, delay: 2 },
  {
    n: 3,
    titulo: 'Te lo llevamos o pasás',
    texto: 'Envío a domicilio o retiro, como te quede mejor.',
    color: ROJO,
    delay: 4,
  },
];

function TarjetaPrecio({
  titulo,
  tiers,
  sabores,
  fondo,
  borde,
  colorTitulo,
  colorSeparador,
  ancha,
}: {
  titulo: string;
  tiers: TierPrecio[];
  sabores: string[];
  fondo: string;
  borde: string;
  colorTitulo: string;
  colorSeparador: string;
  ancha: boolean;
}) {
  const [base, ...resto] = tiers;
  return (
    <div
      className={`rounded-[22px] border-2 px-3.5 py-4 md:flex md:items-center md:gap-6 md:rounded-[26px] md:px-7 md:py-[26px] ${ancha ? 'col-span-2 md:col-span-1' : ''}`}
      style={{ background: fondo, borderColor: borde }}
    >
      <div className="md:flex-none">
        <div className="text-[13px] font-black tracking-[0.06em] md:text-sm md:tracking-[0.08em]" style={{ color: colorTitulo }}>
          {titulo}
        </div>
        <div className="mt-1.5 text-[34px] font-black leading-none md:mt-1 md:text-[52px]" style={{ color: AZUL }}>
          {formatearPesos(base.precio_unitario)}
        </div>
        <div className="text-[13px] text-slate-600 md:text-sm">c/u desde {base.min_cantidad}</div>
        {resto.map((t) => (
          <div key={t.min_cantidad} className="mt-1.5 text-[13px] text-slate-600 md:text-sm">
            Desde {t.min_cantidad}: <b style={{ color: AZUL }}>{formatearPesos(t.precio_unitario)}</b>
          </div>
        ))}
      </div>
      <p
        className="mt-2.5 text-[13px] leading-normal text-slate-700 md:mt-0 md:border-l-2 md:pl-5 md:text-[15px] md:leading-relaxed"
        style={{ borderColor: colorSeparador }}
      >
        {sabores.join(', ')}
      </p>
    </div>
  );
}

const iconoDato = {
  envio: (
    <>
      <path d="M3 6h11v10H3z" />
      <path d="M14 9h4l3 3v4h-7" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  retiro: (
    <>
      <path d="M4 10l2-6h12l2 6" />
      <path d="M5 10v10h14V10" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  pago: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  chat: <path d="M4 20l1.4-4.2A8 8 0 1 1 8.6 19z" />,
};

const DATOS = [
  { icono: iconoDato.envio, titulo: 'Envío gratis', texto: `En compras desde ${formatearPesos(ENVIOS.minimoGratis)}.` },
  { icono: iconoDato.retiro, titulo: 'O pasás a retirar', texto: 'Si es menos, consultanos el envío.' },
  { icono: iconoDato.pago, titulo: 'Efectivo o transferencia', texto: 'Como te quede cómodo.' },
  { icono: iconoDato.chat, titulo: 'Todo por WhatsApp', texto: 'Te confirmamos el pedido antes de prepararlo.' },
];

/** Cinta de polaroids que pasa sola. Se dibuja dos veces para que el loop no tenga corte. */
function CintaFotos() {
  const tanda = (duplicada: boolean) =>
    FOTOS.map((f) => (
      <figure
        key={`${duplicada ? 'b' : 'a'}-${f.src}`}
        aria-hidden={duplicada || undefined}
        className={`wagy-foto m-0 w-[190px] shrink-0 rounded-md bg-white px-2.5 pb-3.5 pt-2.5 shadow-[0_10px_24px_rgba(18,44,84,0.18)] md:w-[230px] md:rounded-lg md:px-3 md:pb-4 md:pt-3 md:shadow-[0_14px_30px_rgba(18,44,84,0.18)] ${duplicada ? 'wagy-dup' : ''}`}
        style={{ transform: `rotate(${f.rot}deg)` }}
      >
        <div className="relative h-[190px] w-[170px] overflow-hidden rounded-[3px] md:h-[230px] md:w-[206px] md:rounded">
          <Image src={f.src} alt={duplicada ? '' : f.alt} fill sizes="(min-width: 768px) 206px, 170px" className="object-cover" />
        </div>
        <figcaption className="mt-2 text-center text-base font-extrabold md:mt-2.5 md:text-lg" style={{ color: AZUL }}>
          {f.nombre}
        </figcaption>
      </figure>
    ));

  return (
    <div className="wagy-cinta relative z-[2] -mx-[18px] mt-[26px] pb-[18px] pt-2.5 md:-mx-10 md:mt-10 md:pb-[22px] md:pt-3.5">
      <div aria-hidden className="wagy-difuminado" />
      <div className="wagy-pista flex w-max gap-4 pl-4 md:gap-7 md:pl-7">
        {tanda(false)}
        {tanda(true)}
      </div>
    </div>
  );
}

// ─── Página ────────────────────────────────────────────────────────────────────

export default async function PreciosPage() {
  const lista = await obtenerListaPreciosPublica();
  const agua = lista?.agua ?? [];
  const crema = lista?.crema ?? [];
  const hayPrecios = agua.length > 0 || crema.length > 0;
  const soloUnTipo = agua.length === 0 || crema.length === 0;

  return (
    <main className={`wagy-landing relative overflow-hidden bg-white text-slate-900 ${nunito.className}`}>
      <style>{ESTILOS}</style>

      {/* ── Hero: promesa + chat de ejemplo ───────────────────────────────── */}
      <section
        className="relative isolate overflow-hidden px-[22px] pb-[60px] pt-7 text-center text-white md:px-10 md:pb-[104px] md:pt-14 md:text-left"
        style={{ background: AZUL }}
      >
        <Palitos cantidad={5} colores={[BLANCO]} opacidad={0.2} semilla={89} />
        <div className="relative z-[2] mx-auto max-w-[1120px] md:grid md:grid-cols-2 md:items-center md:gap-14">
          <div style={{ animation: 'wagy-subir 0.8s ease-out both' }}>
            <Image
              src="/images/wagy-fondo-transparente.png"
              alt="WAGY helados"
              width={84}
              height={84}
              priority
              className="mx-auto h-[72px] w-[72px] object-contain md:mx-0 md:h-[84px] md:w-[84px]"
            />
            <h1 className="mt-3.5 text-[30px] font-black leading-[1.15] md:mt-5 md:text-[50px] md:leading-[1.1]">
              Tus helados favoritos,
              <br className="md:hidden" /> a un mensaje de distancia.
            </h1>
            <p className="mx-auto mt-2.5 max-w-[320px] text-base leading-normal text-[#d6ecf7] md:mx-0 md:mt-4 md:max-w-[460px] md:text-[19px]">
              Somos <b className="text-white">WAGY</b>, una empresa familiar que hace helados de agua y de crema.
            </p>
            <BotonWhatsApp className="mt-7 hidden md:inline-flex" />
          </div>
          <ChatEjemplo precioAgua={precioUnitarioPara(agua, CANTIDAD_EJEMPLO)} />
        </div>
      </section>

      {/* ── Banda celeste: 3 pasos ─────────────────────────────────────────── */}
      <section
        className="relative isolate -mt-px overflow-hidden px-[18px] pb-12 pt-[66px] md:px-10 md:pb-20 md:pt-[104px]"
        style={{ background: CELESTE }}
      >
        <Chorreado />
        <Palitos cantidad={4} colores={[AZUL, BLANCO]} opacidad={0.18} semilla={311} />
        <div className="relative z-[2] mx-auto max-w-[1120px]">
          <h2 className="text-center text-[28px] font-black md:text-[40px]" style={{ color: AZUL }}>
            ¿Cómo pedís?
          </h2>
          <div className="relative mt-[18px] md:mt-8">
          <div
            aria-hidden
            className="absolute left-[16%] right-[16%] top-[54px] hidden border-t-[3px] border-dashed border-[rgba(18,44,84,0.35)] md:block"
          />
          <ol className="relative m-0 flex list-none flex-col gap-3 p-0 md:grid md:grid-cols-3 md:gap-6">
            {PASOS.map((p) => (
              <li
                key={p.n}
                className="relative flex items-center gap-3.5 rounded-[20px] bg-white p-4 md:flex-col md:gap-0 md:rounded-3xl md:px-6 md:py-7 md:text-center"
              >
                <span
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-[22px] font-black text-white md:h-14 md:w-14 md:text-[26px]"
                  style={{ background: p.color, animation: `wagy-pop 6s ease-in-out ${p.delay}s infinite` }}
                >
                  {p.n}
                </span>
                <div>
                  <div className="text-[17px] font-extrabold md:mt-3.5 md:text-xl" style={{ color: AZUL }}>
                    {p.titulo}
                  </div>
                  <div className="text-sm text-slate-600 md:mt-1 md:text-base">{p.texto}</div>
                </div>
              </li>
            ))}
          </ol>
          </div>
        </div>
      </section>

      {/* ── Banda blanca: precios + datos + fotos ──────────────────────────── */}
      <section className="relative isolate -mt-px overflow-hidden bg-white px-[18px] pb-[52px] pt-[54px] md:px-10 md:pb-[76px] md:pt-[84px]">
        <Curva color={CELESTE} />
        <Palitos cantidad={8} colores={[CELESTE, ROJO, AZUL]} opacidad={0.16} semilla={185} />
        <div className="relative z-[2] mx-auto max-w-[1120px]">
          <h2 className="text-center text-[28px] font-black md:text-[40px]" style={{ color: AZUL }}>
            Precios
          </h2>
          <p className="mt-1 text-center text-[15px] text-slate-600 md:text-[17px]">
            {hayDescuentoPorCantidad(agua, crema)
              ? 'Cuantos más llevás, más barato cada uno.'
              : 'Precio por unidad, sin vueltas.'}
          </p>

          {hayPrecios ? (
            <div className="mt-[18px] grid grid-cols-2 gap-2.5 md:mt-[26px] md:gap-5">
              {agua.length > 0 && (
                <TarjetaPrecio
                  titulo="DE AGUA"
                  tiers={agua}
                  sabores={lista!.saboresAgua}
                  fondo="#E9F8FC"
                  borde={CELESTE}
                  colorTitulo="#0b5f78"
                  colorSeparador="rgba(51,197,230,0.5)"
                  ancha={soloUnTipo}
                />
              )}
              {crema.length > 0 && (
                <TarjetaPrecio
                  titulo="DE CREMA"
                  tiers={crema}
                  sabores={lista!.saboresCrema}
                  fondo="#FEECEC"
                  borde={ROJO}
                  colorTitulo="#B3141A"
                  colorSeparador="rgba(240,29,36,0.4)"
                  ancha={soloUnTipo}
                />
              )}
            </div>
          ) : (
            <p className="mx-auto mt-6 max-w-md rounded-[22px] bg-[#F4F8FB] p-6 text-center text-slate-600">
              No hay precios disponibles en este momento. Escribinos por WhatsApp y te pasamos la info. 🙏
            </p>
          )}

          <ul className="m-0 mt-[22px] grid list-none grid-cols-2 gap-2.5 p-0 md:grid-cols-4 md:gap-4">
            {DATOS.map((d) => (
              <li key={d.titulo} className="rounded-[18px] bg-[#F4F8FB] p-3.5 md:rounded-[20px] md:p-[18px]">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl md:h-11 md:w-11 md:rounded-[14px]"
                  style={{ background: AZUL, color: CELESTE }}
                >
                  <svg
                    aria-hidden
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {d.icono}
                  </svg>
                </div>
                <div className="mt-2.5 text-[15px] font-extrabold md:mt-3 md:text-[17px]" style={{ color: AZUL }}>
                  {d.titulo}
                </div>
                <div className="mt-0.5 text-[13px] leading-snug text-slate-600 md:text-[15px]">{d.texto}</div>
              </li>
            ))}
          </ul>
        </div>
        <CintaFotos />
      </section>

      {/* ── Cierre ─────────────────────────────────────────────────────────── */}
      <footer
        className="relative isolate -mt-px overflow-hidden px-[22px] pb-10 pt-14 text-center text-white md:px-10 md:pb-[52px] md:pt-[84px] md:text-left"
        style={{ background: AZUL }}
      >
        <Curva color={BLANCO} />
        <Palitos cantidad={2} colores={[BLANCO]} opacidad={0.18} semilla={648} />
        <div className="relative z-[2] mx-auto flex max-w-[1120px] flex-col items-center md:flex-row md:flex-wrap md:justify-between md:gap-8">
          <div>
            <p className="m-0 text-[26px] font-black md:text-4xl">¿Arrancamos?</p>
            <p className="mt-1.5 text-[15px] text-[#cfe8f5] md:text-[17px]">Mandanos un mensaje y lo armamos juntos.</p>
          </div>
          <div className="mt-5 flex flex-col items-center gap-[22px] md:mt-0 md:flex-row md:gap-3.5">
            <BotonWhatsApp className="inline-flex" />
            <div className="flex gap-3 md:gap-3.5">
              <a
                href={CONTACTO.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram de WAGY helados"
                className="flex h-[46px] w-[46px] items-center justify-center rounded-full transition hover:scale-110 md:h-[52px] md:w-[52px]"
                style={{ background: CELESTE, color: AZUL }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zm0 10.162a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                </svg>
              </a>
              <a
                href={CONTACTO.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook de WAGY helados"
                className="flex h-[46px] w-[46px] items-center justify-center rounded-full transition hover:scale-110 md:h-[52px] md:w-[52px]"
                style={{ background: CELESTE, color: AZUL }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
            </div>
          </div>
          <p className="mt-5 text-[13px] text-[#cfe8f5] md:hidden">WAGY helados — ¡Viví el sabor!</p>
        </div>
      </footer>
    </main>
  );
}
