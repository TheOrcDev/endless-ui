import { notFound } from "next/navigation";

export default function DevLayout({ children }: LayoutProps<"/dev">) {
  if (process.env.NODE_ENV === "production") notFound();
  return <div className="mx-auto w-full max-w-5xl p-8">{children}</div>;
}
