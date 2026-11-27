declare module 'imagetracerjs' {
  /** Opciones soportadas por imagetracerjs 1.2.6 (ver `optionpresets.default`). */
  export interface ImageTracerOptions {
    corsenabled?: boolean;
    ltres?: number;
    qtres?: number;
    pathomit?: number;
    rightangleenhance?: boolean;
    colorsampling?: 0 | 1 | 2;
    numberofcolors?: number;
    mincolorratio?: number;
    colorquantcycles?: number;
    layering?: 0 | 1 | 2 | 3;
    strokewidth?: number;
    linefilter?: boolean;
    scale?: number;
    roundcoords?: number;
    viewbox?: boolean;
    desc?: boolean;
    lcpr?: number;
    qcpr?: number;
    blurradius?: number;
    blurdelta?: number;
  }

  /** Resultado de `imagedataToTracedata`: capas, paleta y dimensiones. */
  export interface ImageTracerResult {
    layers: unknown[];
    palette: unknown[];
    width: number;
    height: number;
  }

  export function imagedataToTracedata(img: ImageData, options?: ImageTracerOptions): ImageTracerResult;
  export function imagedataToSVG(img: ImageData, options?: ImageTracerOptions): string;
  /** Carga una URL y entrega el tracedata al terminar. */
  export function imageToTracedata(
    url: string,
    callback: (result: ImageTracerResult) => void,
    options?: ImageTracerOptions
  ): void;
  /** Carga una URL y entrega el SVG generado al terminar. */
  export function imageToSVG(
    url: string,
    callback: (svg: string) => void,
    options?: ImageTracerOptions
  ): void;

  const ImageTracer: {
    imagedataToTracedata: typeof imagedataToTracedata;
    imageToTracedata: typeof imageToTracedata;
    imagedataToSVG: typeof imagedataToSVG;
    imageToSVG: typeof imageToSVG;
  };

  export default ImageTracer;
}
