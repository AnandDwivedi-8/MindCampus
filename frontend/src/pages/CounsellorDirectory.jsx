import { useEffect, useMemo, useState } from 'react';
import { Search, Star, Video, MapPin } from 'lucide-react';
import BookingModal from '../components/BookingModal';
import api from '../services/api';

export default function CounsellorDirectory() {
  const [search, setSearch] = useState('');
  const [counsellors, setCounsellors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [selectedCounsellor, setSelectedCounsellor] = useState(null);

  const fetchCounsellors = async (isRetry = false) => {
    setError('');
    if (isRetry) setRetrying(true);
    try {
      const response = await api.get('/appointments/counsellors');
        setCounsellors(response.data.map((counsellor) => ({
          ...counsellor,
          name: counsellor.full_name,
          role: 'Counsellor',
          specialization: counsellor.specialization || 'General wellness support',
          experience: 'Campus wellness team',
          languages: 'English',
          availability: 'Available for booking',
          avatar: counsellor.full_name.split(' ').map((part) => part[0]).join('').slice(0, 2),
        })));
    } catch (requestError) {
      console.error('Counsellor directory fetch failed:', requestError);
      setError('Counsellors could not be loaded. Please try again.');
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  };

  useEffect(() => {
    fetchCounsellors();
  }, []);

  const filteredCounsellors = useMemo(() => {
    const query = search.toLowerCase();
    return counsellors.filter((person) => {
      return (
        person.name.toLowerCase().includes(query) ||
        person.specialization.toLowerCase().includes(query) ||
        person.languages.toLowerCase().includes(query)
      );
    });
  }, [search, counsellors]);

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="text-sm uppercase tracking-[0.2em] text-violet-300">MindCampus</p>
          <h1 className="mt-2 text-3xl font-bold">Find the right counsellor</h1>
        </header>

        <div className="mb-8 rounded-3xl border border-slate-700 bg-slate-900/60 p-3">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3">
            <Search className="h-5 w-5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, specialization, or language"
              aria-label="Search counsellors by name, specialization, or language"
              className="w-full border-0 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {loading && <p className="text-slate-400" role="status">Loading counsellors...</p>}
        {!loading && error && (
          <div className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-100" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => fetchCounsellors(true)}
              disabled={retrying}
              className="mt-3 rounded-xl bg-red-500/20 px-3 py-2 font-semibold disabled:opacity-50"
            >
              {retrying ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        )}
        {!loading && !error && filteredCounsellors.length === 0 && (
          <p className="text-slate-400" role="status">
            {search ? 'No counsellors match your search.' : 'No counsellors are available right now.'}
          </p>
        )}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredCounsellors.map((person) => (
            <div
              key={person.id}
              className="rounded-[28px] border border-slate-700 bg-slate-900/70 p-5 shadow-lg shadow-slate-950/30"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 text-sm font-bold">
                    {person.avatar}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">{person.name}</h2>
                    <p className="text-sm text-violet-300">{person.role}</p>
                  </div>
                </div>
                <div className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-300">
                  {person.availability}
                </div>
              </div>

              <div className="space-y-3 text-sm text-slate-300">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-400" />
                  {person.specialization}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-sky-400" />
                  {person.experience} experience
                </div>
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-violet-400" />
                  Languages: {person.languages}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCounsellor(person)}
                className="mt-5 w-full rounded-xl bg-gradient-to-r from-violet-500 to-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:brightness-110"
              >
                Book Appointment
              </button>
            </div>
          ))}
        </div>
      </div>

      <BookingModal
        counsellor={selectedCounsellor}
        isOpen={Boolean(selectedCounsellor)}
        onClose={() => setSelectedCounsellor(null)}
      />
    </div>
  );
}
