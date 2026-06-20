import { useLocation } from "wouter";
import type { ReactNode, MouseEvent } from "react";

type LinkProps = {
  href: any;
  children?: ReactNode;
  [key: string]: any;
};

export default function Link({ href, children, onClick, target, ...rest }: LinkProps) {
  const [, navigate] = useLocation();
  const resolved =
    typeof href === "string" ? href : href?.pathname || href?.href || "/";
  const isExternal = /^https?:\/\//i.test(resolved) || target === "_blank";

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (isExternal || e.defaultPrevented) return;
    e.preventDefault();
    navigate(resolved);
  };

  return (
    <a href={resolved} onClick={handleClick} target={target} {...rest}>
      {children}
    </a>
  );
}
