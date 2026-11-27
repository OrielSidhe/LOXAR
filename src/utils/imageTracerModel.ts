/**
 * Extrae los atributos `d` de un SVG de imagetracerjs y los concatena en un
 * solo valor usable por `<path>`. La librería genera un `<path>` por capa;
 * el editor de neografía trabaja con una única ruta combinada.
 */
export const extractSvgPaths = (svg: string): string => {
  const paths: string[] = [];
  const regex = /d="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(svg)) !== null) {
    paths.push(match[1]);
  }
  return paths.join(' ');
};
