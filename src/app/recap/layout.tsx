import { chakra } from "../fonts";

export default function RecapLayout({ children }: { children: React.ReactNode }) {
  return <div className={chakra.variable}>{children}</div>;
}
