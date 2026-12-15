import Link from "next/link";

export default function PageNavLink({ href, children, pending }: {
  href: string;
  children: string;
  pending?: string;
}) {
  const forward = pending !== undefined;
  const arrow = (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={forward ? "M5 12h14m-6-6 6 6-6 6" : "M19 12H5m6 6-6-6 6-6"} />
    </svg>
  );

  return (
    <Link href={href} className={forward ? "page-nav-link page-nav-link-forward" : "page-nav-link"}>
      {!forward && arrow}
      <span>{children}</span>
      {forward && <><span className="page-nav-count">{pending}<span className="sr-only"> menunggu diproses</span></span>{arrow}</>}
    </Link>
  );
}
