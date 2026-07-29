"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, Upload, X } from "lucide-react";

type AvatarCropperProps = {
  endpoint: string;
  name: string;
  onUploaded: (imageUrl: string) => void;
  buttonLabel?: string;
  userId?: string | null;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo leer la imagen."));
    image.src = src;
  });
}

export default function AvatarCropper({
  endpoint,
  name,
  onUploaded,
  buttonLabel = "Subir foto",
  userId,
}: AvatarCropperProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [zoom, setZoom] = useState(1.15);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setSourceUrl(URL.createObjectURL(file));
    setZoom(1.15);
    setOffsetX(0);
    setOffsetY(0);
    setError("");
    event.target.value = "";
  };

  const close = () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setSourceUrl("");
    setError("");
  };

  const resetCrop = () => {
    setZoom(1.15);
    setOffsetX(0);
    setOffsetY(0);
  };

  const confirmCrop = async () => {
    if (!sourceUrl) return;

    try {
      setSaving(true);
      setError("");

      const image = await loadImage(sourceUrl);
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");

      if (!context) throw new Error("No se pudo preparar el recorte.");

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);

      const baseScale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      const scale = baseScale * zoom;
      const drawWidth = image.naturalWidth * scale;
      const drawHeight = image.naturalHeight * scale;
      const maxX = Math.max(0, (drawWidth - size) / 2);
      const maxY = Math.max(0, (drawHeight - size) / 2);
      const x = (size - drawWidth) / 2 + (offsetX / 100) * maxX;
      const y = (size - drawHeight) / 2 + (offsetY / 100) * maxY;

      context.drawImage(image, x, y, drawWidth, drawHeight);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error("No se pudo generar la imagen."));
          },
          "image/webp",
          0.92
        );
      });

      const formData = new FormData();
      formData.append("file", blob, "avatar.webp");
      if (userId) formData.append("userId", userId);

      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error || "No se pudo subir la foto.");
      }

      onUploaded(data.imageUrl);
      close();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo subir la foto.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-slate-50"
      >
        <Camera className="h-4 w-4" />
        {buttonLabel}
      </button>
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={chooseFile}
      />

      {sourceUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 py-6 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase text-cyan-700">Recortar foto</p>
                <h2 className="mt-1 text-xl font-black">Ajusta el icono de {name || "usuario"}</h2>
              </div>
              <button
                type="button"
                onClick={close}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
              <div className="mx-auto h-64 w-64 overflow-hidden rounded-full border-4 border-white bg-slate-100 shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sourceUrl}
                  alt="Vista previa del avatar"
                  className="h-full w-full object-cover"
                  style={{
                    transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
                    transformOrigin: "center",
                  }}
                />
              </div>

              <div className="space-y-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">Zoom</span>
                  <input
                    className="w-full accent-cyan-700"
                    type="range"
                    min="1"
                    max="3"
                    step="0.01"
                    value={zoom}
                    onChange={(event) => setZoom(Number(event.target.value))}
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">Horizontal</span>
                  <input
                    className="w-full accent-cyan-700"
                    type="range"
                    min="-100"
                    max="100"
                    value={offsetX}
                    onChange={(event) => setOffsetX(Number(event.target.value))}
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">Vertical</span>
                  <input
                    className="w-full accent-cyan-700"
                    type="range"
                    min="-100"
                    max="100"
                    value={offsetY}
                    onChange={(event) => setOffsetY(Number(event.target.value))}
                  />
                </label>
                <button
                  type="button"
                  onClick={resetCrop}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Centrar
                </button>
              </div>
            </div>

            {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

            <div className="mt-5 flex justify-end gap-3 border-t border-slate-200 pt-5">
              <button
                type="button"
                onClick={close}
                className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmCrop}
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-cyan-700 px-4 text-sm font-semibold text-white hover:bg-cyan-800 disabled:bg-slate-400"
              >
                <Upload className="h-4 w-4" />
                {saving ? "Subiendo..." : "Usar foto"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
