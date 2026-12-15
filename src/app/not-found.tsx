import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16" style={{ background: "#FAF6F0" }}>
      <div className="max-w-md w-full text-center rounded-3xl bg-white p-10" style={{ border: "1px solid #EAE2D9" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "#2D5A3D" }}>404</p>
        <h1 className="text-2xl font-serif font-bold mb-2" style={{ color: "#1A1D21" }}>
          Page not found
        </h1>
        <p className="text-sm mb-6" style={{ color: "#5A5F6B" }}>
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/" className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold" style={{ background: "#2D5A3D" }}>
            Go home
          </Link>
          <Link href="/shop" className="px-5 py-2.5 rounded-xl text-sm font-semibold border" style={{ color: "#2D5A3D", borderColor: "#EAE2D9" }}>
            Browse shop
          </Link>
        </div>
      </div>
    </div>
  );
}
