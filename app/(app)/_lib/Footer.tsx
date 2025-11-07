import Link from "next/link";
import { SITE_NAME } from "@/lib/constants";

export const Footer = () => {
  return (
    <footer id="footer" className="border-t mt-12 pb-22">
      <section className="container mx-auto max-w-7xl px-4 py-8 text-center">
        <Link href="/" className="underline">
          {SITE_NAME}
        </Link>{" "}
        is lovingly made by{" "}
        <a href="https://pablofernandez.tech" className="underline">
          Pablo Fernandez
        </a>
        . &copy; {new Date().getFullYear()} All rights reserved.
      </section>
    </footer>
  );
};
