import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../services/api";
import { BrandLogo } from "../../components/common/BrandLogo";
function TicketViewPage() {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!id) return;
    api.get(`/tickets/${id}`).then(setTicket).catch((err) => setError(err.message));
  }, [id]);
  if (error) {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <p className="text-white font-display font-bold text-xl">{error}</p>
        <Link to="/dashboard" className="btn-brand inline-block mt-4 px-5 py-2 rounded-lg text-xs font-semibold">
          Back to Dashboard
        </Link>
      </div>;
  }
  if (!ticket) {
    return <div className="min-h-screen bg-[#050505] pt-28 flex justify-center"><div className="w-80 h-96 skeleton rounded-2xl" /></div>;
  }
  return <div className="min-h-screen bg-[#050505] pt-24 pb-16 px-4 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#111115] border border-white/15 overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-[#050505] border-b border-white/10 flex items-center justify-between">
          <BrandLogo size="sm" />
          <span className="text-xs font-semibold text-[#FF1A1A]">{ticket.status}</span>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <p className="font-mono-tabular text-xs text-white/50">{ticket.bookingRef}</p>
            <h1 className="font-display font-bold text-2xl text-white mt-1">{ticket.movie?.title}</h1>
            <p className="text-xs text-white/60 mt-1">{ticket.theatre?.name} · {ticket.screenName}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-xs">
            <div>
              <p className="text-white/45">Date</p>
              <p className="font-mono-tabular text-white font-semibold">{ticket.show?.date}</p>
            </div>
            <div>
              <p className="text-white/45">Time</p>
              <p className="font-mono-tabular text-white font-semibold">{ticket.show?.startTime}</p>
            </div>
            <div>
              <p className="text-white/45">Seats</p>
              <p className="font-mono-tabular text-[#FF1A1A] font-semibold">{ticket.seats.join(", ")}</p>
            </div>
          </div>
          <div className="flex justify-center">
            <img src={ticket.qrDataUrl} alt={ticket.bookingRef} className="w-44 h-44 bg-white p-2 rounded-xl" />
          </div>
          <button
    type="button"
    onClick={() => void api.download(`/tickets/${ticket.id}/pdf`, `IMOVIES-${ticket.bookingRef}.pdf`)}
    className="btn-brand w-full py-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2"
  >
            <Download className="w-4 h-4" /> Download PDF Ticket
          </button>
        </div>
      </div>
    </div>;
}
export {
  TicketViewPage
};
