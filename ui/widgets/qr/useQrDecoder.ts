import { useCallback, useEffect, useRef, useState } from "react";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

export type QrCameraState = "idle" | "starting" | "scanning" | "denied" | "unsupported" | "error";

/**
 * Cámara + decodificación QR. BarcodeDetector nativo si existe; si no, jsQR (carga diferida).
 * Llama a onDecode una sola vez por valor distinto (debounce interno).
 */
export function useQrDecoder(onDecode: (value: string) => void, opts: { enabled?: boolean; intervalMs?: number } = {}) {
  const { enabled = true, intervalMs = 180 } = opts;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastRef = useRef<string>("");
  const cbRef = useRef(onDecode);
  cbRef.current = onDecode;
  const [state, setState] = useState<QrCameraState>("idle");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [torch, setTorch] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);

  const stop = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setState("idle");
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    let cancelled = false;
    let detector: Detector | null = null;
    let jsqr: ((d: Uint8ClampedArray, w: number, h: number) => { data: string } | null) | null = null;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = async () => {
      const video = videoRef.current;
      if (cancelled || !video) return;
      try {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          let value: string | null = null;
          if (detector) {
            const codes = await detector.detect(video);
            value = codes[0]?.rawValue ?? null;
          } else if (jsqr && ctx) {
            const scale = Math.min(1, 640 / video.videoWidth);
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            value = jsqr(img.data, img.width, img.height)?.data ?? null;
          }
          if (value && value !== lastRef.current) {
            lastRef.current = value;
            cbRef.current(value);
          }
        }
      } catch {
        /* frame perdido: seguimos */
      }
      if (!cancelled) timerRef.current = window.setTimeout(tick, intervalMs);
    };

    (async () => {
      setState("starting");
      try {
        const BD = (window as any).BarcodeDetector;
        if (BD) {
          const formats: string[] = (await BD.getSupportedFormats?.()) ?? ["qr_code"];
          if (formats.includes("qr_code")) detector = new BD({ formats: ["qr_code"] });
        }
        if (!detector) jsqr = (await import("jsqr")).default as any;
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorchSupported(Boolean(caps.torch));
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setState("scanning");
        void tick();
      } catch (e) {
        if (cancelled) return;
        const name = (e as { name?: string })?.name;
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "error");
      }
    })();

    return () => {
      cancelled = true;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [enabled, facing, intervalMs]);

  const flip = useCallback(() => setFacing((f) => (f === "environment" ? "user" : "environment")), []);
  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torch;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorch(next);
    } catch {
      setTorchSupported(false);
    }
  }, [torch]);
  const resetLast = useCallback(() => {
    lastRef.current = "";
  }, []);

  return { videoRef, state, stop, flip, torch, torchSupported, toggleTorch, resetLast };
}
