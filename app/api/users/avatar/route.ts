import { mkdir, writeFile } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, withApiSession } from "@/lib/auth";
import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  avatarExtensionForType,
  getUserAvatarPaths,
} from "@/lib/uploads";

export async function POST(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);

    const formData = await req.formData();
    const file = formData.get("file");
    const userId = String(formData.get("userId") || "").trim();

    if (!userId) {
      return NextResponse.json(
        { error: "Primero guarda el usuario para asociar su foto." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Selecciona una imagen." }, { status: 400 });
    }

    if (!AVATAR_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "La imagen debe ser JPG, PNG, WebP o GIF." },
        { status: 400 }
      );
    }

    if (file.size > AVATAR_MAX_BYTES) {
      return NextResponse.json(
        { error: "La imagen no debe superar 2 MB." },
        { status: 400 }
      );
    }

    const storedName = `avatar-${Date.now()}.${avatarExtensionForType(file.type)}`;
    const paths = getUserAvatarPaths(userId, storedName);
    await mkdir(paths.directory, { recursive: true });

    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(paths.absolutePath, bytes);

    await prisma.user.update({
      where: { id: userId },
      data: { imageUrl: paths.publicUrl },
    });

    return NextResponse.json({ imageUrl: paths.publicUrl, persisted: true });
  });
}
