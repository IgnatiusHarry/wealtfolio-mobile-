import type { CSSProperties } from "react";

type ImageProps = {
  src: any;
  alt?: string;
  width?: number | string;
  height?: number | string;
  fill?: boolean;
  style?: CSSProperties;
  className?: string;
  [key: string]: any;
};

export default function Image({
  src,
  alt = "",
  width,
  height,
  fill,
  style,
  priority,
  quality,
  loader,
  placeholder,
  blurDataURL,
  unoptimized,
  sizes,
  ...rest
}: ImageProps) {
  const resolvedSrc = typeof src === "object" && src ? src.src || src.default : src;
  const fillStyle: CSSProperties = fill
    ? { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }
    : {};
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      width={fill ? undefined : (width as any)}
      height={fill ? undefined : (height as any)}
      style={{ ...fillStyle, ...style }}
      {...rest}
    />
  );
}
