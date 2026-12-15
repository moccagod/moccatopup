import Image from "next/image";

export default function MocCashMark({ className = "" }: { className?: string }) {
  return <Image className={`moccash-mark ${className}`} src="/MocCash.png" width={48} height={48} alt="" aria-hidden="true" />;
}
