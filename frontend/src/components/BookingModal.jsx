import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Clock3, Video, MapPin, X } from 'lucide-react';
import api from '../services/api';

const timeSlots = ['10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM', '06:30 PM'];

const formatDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDateLabel = (date) => date.toLocaleDateString(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

export default function BookingModal({ counsellor, isOpen, onClose }) {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [sessionMode, setSessionMode] = useState('online');
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [availableSlots, setAvailableSlots] = useState(timeSlots);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowValue = formatDateValue(tomorrow);
  const availableDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index + 1);
    return date;
  });

  useEffect(() => {
    if (!isOpen || !selectedDate || !counsellor?.id) return undefined;

    let cancelled = false;
    setIsLoadingAvailability(true);
    setBookingError('');
    api.get('/appointments/availability', {
      params: { counsellor_id: Number(counsellor.id), date: selectedDate },
    }).then((response) => {
      if (cancelled) return;
      const slots = response.data?.available_slots || [];
      setAvailableSlots(slots);
      setSelectedSlot((current) => (slots.includes(current) ? current : ''));
    }).catch((error) => {
      if (cancelled) return;
      console.error('Availability lookup failed:', error);
      setAvailableSlots([]);
      setSelectedSlot('');
      setBookingError('Available time slots could not be loaded. Please try again.');
    }).finally(() => {
      if (!cancelled) setIsLoadingAvailability(false);
    });

    return () => {
      cancelled = true;
    };
  }, [counsellor?.id, isOpen, selectedDate]);

  if (!isOpen || !counsellor) return null;

  const handleBooking = async () => {
    if (!selectedDate || !selectedSlot) return;

    const normalizedDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
      ? selectedDate
      : new Date(`${selectedDate}T00:00:00`).toISOString().slice(0, 10);

    setBooking(true);
    setBookingError('');
    setBookingSuccess('');
    try {
      const response = await api.post('/appointments/book', {
        counsellor_id: Number(counsellor.id),
        date: normalizedDate,
        time_slot: selectedSlot,
        session_type: sessionMode === 'online' ? 'online' : 'in-person',
      });

      setBookingSuccess('Appointment booked successfully.');
      onClose();
      if (sessionMode === 'online') {
        navigate(`/session/${response.data.id}`);
      }
    } catch (error) {
      console.error('Booking failed:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        payload: {
          counsellor_id: Number(counsellor.id),
          date: normalizedDate,
          time_slot: selectedSlot,
          session_type: sessionMode === 'online' ? 'online' : 'in-person',
        },
      });
      setBookingError(
        error.response?.data?.detail || 'Unable to book the appointment. Please try again.',
      );
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-[28px] border border-slate-700 bg-slate-900/95 p-5 shadow-2xl shadow-slate-950/60">
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 text-lg font-bold">
              {counsellor.name?.charAt(0) || 'C'}
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white">{counsellor.name}</h3>
              <p className="text-sm text-violet-300">{counsellor.specialization}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 grid gap-3 rounded-2xl border border-slate-700 bg-slate-800/60 p-4 md:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Experience</p>
            <p className="mt-1 text-base font-semibold text-white">{counsellor.experience || '5+ years'}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Languages</p>
            <p className="mt-1 text-base font-semibold text-white">{counsellor.languages || 'English'}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Status</p>
            <p className="mt-1 text-base font-semibold text-emerald-300">{counsellor.availability || 'Available'}</p>
          </div>
        </div>

        <div className="space-y-6">
          {bookingError && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
              {bookingError}
            </div>
          )}
          {bookingSuccess && (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100" role="status">
              {bookingSuccess}
            </div>
          )}
          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-200">
              <CalendarDays className="h-4 w-4 text-violet-400" />
              Select date
            </label>
            <input
              type="date"
              value={selectedDate}
              min={tomorrowValue}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2.5 text-white focus:border-violet-400 focus:outline-none"
            />
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {availableDates.map((date) => {
                const value = formatDateValue(date);
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSelectedDate(value)}
                    className={[
                      'rounded-xl border px-2 py-2 text-xs font-medium transition',
                      selectedDate === value
                        ? 'border-violet-400 bg-violet-500/20 text-violet-100'
                        : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-violet-400',
                    ].join(' ')}
                  >
                    {formatDateLabel(date)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-200">
              <Clock3 className="h-4 w-4 text-violet-400" />
              Select time slot
            </label>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {timeSlots.map((slot) => {
                const isAvailable = availableSlots.includes(slot);
                return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  disabled={isLoadingAvailability || !isAvailable}
                  className={[
                    'rounded-xl border px-3 py-2 text-sm font-medium transition',
                    selectedSlot === slot
                      ? 'border-violet-400 bg-violet-500/15 text-violet-200'
                      : isAvailable
                        ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500'
                        : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500 line-through',
                  ].join(' ')}
                >
                  {slot}
                </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-400" role="status">
              {isLoadingAvailability
                ? 'Checking live availability...'
                : availableSlots.length === 0
                  ? 'No slots are available for this date.'
                  : 'Unavailable slots are disabled.'}
            </p>
          </div>

          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-200">
              <Video className="h-4 w-4 text-violet-400" />
              Session mode
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3 text-slate-200">
                <input
                  type="radio"
                  name="sessionMode"
                  value="online"
                  checked={sessionMode === 'online'}
                  onChange={() => setSessionMode('online')}
                  className="h-4 w-4 accent-violet-500"
                />
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-violet-400" />
                  Online Video Session
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3 text-slate-200">
                <input
                  type="radio"
                  name="sessionMode"
                  value="inperson"
                  checked={sessionMode === 'inperson'}
                  onChange={() => setSessionMode('inperson')}
                  className="h-4 w-4 accent-violet-500"
                />
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-violet-400" />
                  In-Person
                </div>
              </label>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleBooking}
            disabled={booking || !selectedDate || !selectedSlot}
            className="rounded-xl bg-gradient-to-r from-violet-500 to-blue-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {booking ? 'Booking...' : 'Confirm Booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
