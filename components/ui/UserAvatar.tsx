"use client";

import { useEffect, useState } from "react";

type UserAvatarProps = {
  name: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

const sizes = {
  sm: "h-9 w-9 text-sm",
  md: "h-12 w-12 text-sm",
  lg: "h-28 w-28 text-3xl",
  xl: "h-32 w-32 text-4xl",
};

export function userInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U"
  );
}

export default function UserAvatar({
  name,
  imageUrl,
  size = "md",
  className = "",
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-cyan-700 font-black text-white ${sizes[size]} ${className}`}
    >
      {imageUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        userInitials(name)
      )}
    </div>
  );
}
