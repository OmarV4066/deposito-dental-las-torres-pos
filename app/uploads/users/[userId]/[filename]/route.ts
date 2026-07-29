import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getUploadsRoot, sanitizeUploadSegment } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteParams = {
  params: Promise<{
    userId: string;
    filename: string;
  }>;
};

const contentTypes: Record<string, string> = {
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(_: Request, { params }: RouteParams) {
  const { userId, filename } = await params;
  const safeUserId = sanitizeUploadSegment(userId);
  const safeFilename = path.basename(filename);

  if (!safeUserId || safeUserId !== userId || safeFilename !== filename) {
    return new NextResponse("Archivo no valido.", { status: 400 });
  }

  const extension = path.extname(safeFilename).toLowerCase();
  const contentType = contentTypes[extension];

  if (!contentType) {
    return new NextResponse("Tipo de archivo no permitido.", { status: 400 });
  }

  const uploadsRoot = getUploadsRoot();
  const absolutePath = path.join(
    /*turbopackIgnore: true*/ uploadsRoot,
    safeUserId,
    safeFilename
  );
  const normalizedRoot = path.resolve(uploadsRoot);
  const normalizedPath = path.resolve(absolutePath);

  if (!normalizedPath.startsWith(`${normalizedRoot}${path.sep}`)) {
    return new NextResponse("Ruta no permitida.", { status: 400 });
  }

  try {
    const fileStat = await stat(normalizedPath);
    if (!fileStat.isFile()) {
      return new NextResponse("No encontrado.", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const file = await readFile(normalizedPath);
    return new NextResponse(file, {
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Length": String(file.byteLength),
        "Content-Type": contentType,
      },
    });
  } catch {
    return new NextResponse("No encontrado.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
