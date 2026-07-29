import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withApiSession } from "@/lib/auth";
import {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  avatarExtensionForType,
  getUserAvatarPaths,
} from "@/lib/uploads";

export async function POST(req: NextRequest) {
  return withApiSession(req, async (session) => {
    const formData = await req.formData();
    const file = formData.get("file");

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

    const storedName = `avatar-${Date.now()}-${randomUUID().slice(0, 8)}.${avatarExtensionForType(file.type)}`;
    const paths = getUserAvatarPaths(session.user.id, storedName);

    await mkdir(paths.directory, { recursive: true });
    await writeFile(paths.absolutePath, Buffer.from(await file.arrayBuffer()));

    await prisma.user.update({
      where: { id: session.user.id },
      data: { imageUrl: paths.publicUrl },
    });

    return NextResponse.json({ imageUrl: paths.publicUrl });
  });
}
