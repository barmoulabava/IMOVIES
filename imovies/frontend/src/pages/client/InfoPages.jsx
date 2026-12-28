import { Link } from "react-router-dom";
function InfoPage({ title, subtitle, paragraphs }) {
  return <div className="min-h-screen bg-[#050505] pt-28 pb-16 max-w-3xl mx-auto px-4 md:px-8 space-y-6">
      <div>
        <h1 className="font-display font-bold text-3xl md:text-4xl text-white">{title}</h1>
        <p className="text-sm text-[#FF1A1A] mt-2">{subtitle}</p>
      </div>
      <div className="space-y-4 text-sm md:text-base text-white/75 leading-relaxed">
        {paragraphs.map((p, idx) => <p key={idx}>{p}</p>)}
      </div>
      <div className="pt-4">
        <Link to="/" className="btn-brand inline-block px-5 py-2.5 rounded-lg text-xs font-semibold">
          Back to Home
        </Link>
      </div>
    </div>;
}
function NotFoundPage() {
  return <div className="min-h-screen bg-[#050505] pt-28 pb-16 px-4 flex flex-col items-center justify-center text-center">
      <p className="font-mono-tabular text-sm text-[#FF1A1A]">404</p>
      <h1 className="font-display font-bold text-4xl text-white mt-2">Scene not found</h1>
      <p className="text-sm text-white/60 mt-2 max-w-sm">
        The page you requested does not exist or has moved to another auditorium.
      </p>
      <Link to="/" className="btn-brand mt-6 px-6 py-3 rounded-lg text-sm font-semibold">
        Return Home
      </Link>
    </div>;
}
export {
  InfoPage,
  NotFoundPage
};
