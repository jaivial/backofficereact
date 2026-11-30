import React, { useMemo } from "react";
import qrcode from "qrcode-generator";

export type QrCodeSvgProps = {
  value: string;
  /** Corrección de errores (M por defecto, como los QR impresos). */
  level?: "L" | "M" | "Q" | "H";
  className?: string;
  title?: string;
};

/** QR real generado en cliente (SVG nítido, sin red). */
export function QrCodeSvg({ value, level = "M", className, title = "Código QR" }: QrCodeSvgProps) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, level);
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { size: n + 4, path: d };
  }, [value, level]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={title} shapeRendering="crispEdges" data-ui="qr-code-svg">
      <rect width={size} height={size} fill="#fff" data-slot="qr-bg" />
      <path d={path} fill="#000" data-slot="qr-modules" />
    </svg>
  );
}
