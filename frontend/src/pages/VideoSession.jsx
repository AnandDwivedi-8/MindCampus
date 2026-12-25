import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import Peer from 'peerjs';
import { Camera, CameraOff, MessageSquareText, Mic, MicOff, MonitorUp, PhoneOff, NotebookPen, Users } from 'lucide-react';
import api from '../services/api';

const TURN_USERNAME = import.meta.env.VITE_TURN_USERNAME;
const TURN_PASSWORD = import.meta.env.VITE_TURN_PASSWORD;
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  ...(TURN_USERNAME && TURN_PASSWORD
    ? [
        {
          urls: 'turn:free.expressturn.com:3478',
          username: TURN_USERNAME,
          credential: TURN_PASSWORD,
        },
        {
          urls: 'turn:free.expressturn.com:3478?transport=tcp',
          username: TURN_USERNAME,
          credential: TURN_PASSWORD,
        },
      ]
    : []),
];

const mediaConstraints = {
  video: true,
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: false,
    channelCount: 1,
  },
};

export default function VideoSession() {
  const { id } = useParams();
  const userRole = localStorage.getItem('mindcampus_role') || 'student';
  const wsProtocol =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss' : 'ws';
  const sessionId = id || 'room';
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const screenVideoRef = useRef(null);
  const peerRef = useRef(null);
  const socketRef = useRef(null);
  const callRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'system',
      text: userRole === 'counsellor'
        ? 'Session workspace ready. Use the chat to coordinate with the student.'
        : 'Session chat is ready. You can message your counsellor here.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [notes, setNotes] = useState('');
  const [showEndCallModal, setShowEndCallModal] = useState(false);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Connecting securely...');
  const [connectionError, setConnectionError] = useState('');
  const [isScreenShareSupported, setIsScreenShareSupported] = useState(false);

  const attachRemoteStream = (stream) => {
    const video = remoteVideoRef.current;
    if (!video) return;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = true;
    });
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    video.volume = 1;
    video.play().catch(() => {
      setConnectionError('Tap Mute or Unmute once to enable call audio on this device.');
    });
    setConnectionStatus('Connected');
  };

  const enableRemoteAudio = async () => {
    const video = remoteVideoRef.current;
    if (!video?.srcObject) return;
    video.muted = false;
    try {
      await video.play();
      setConnectionError('');
    } catch {
      setConnectionError('Increase the device volume and allow audio for this call.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    const setupPeer = async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setConnectionError(
          'Video requires HTTPS on network devices. Open this app on localhost or use an HTTPS network URL, then allow camera and microphone access.',
        );
        setConnectionStatus('Secure connection required');
        return;
      }

      let ticket;
      try {
        const response = await api.post('/auth/websocket-ticket', null, {
          params: { appointment_id: id },
        });
        ticket = response.data.ticket;
      } catch {
        setConnectionError('Secure session authorization failed. Please leave and rejoin.');
        setConnectionStatus('Authorization unavailable');
        return;
      }

      setIsScreenShareSupported(typeof navigator.mediaDevices.getDisplayMedia === 'function');
      const currentPeer = new Peer({
        config: {
          iceServers: ICE_SERVERS,
          iceTransportPolicy: 'relay',
        },
      });
      peerRef.current = currentPeer;
      const ws = new WebSocket(
        `${wsProtocol}://${window.location.host}/ws/signaling/session-${sessionId}?ticket=${encodeURIComponent(ticket)}`,
      );
      socketRef.current = ws;
      let localStream = null;
      let peerIsOpen = false;
      const remotePeerIds = new Set();
      const announcedPeers = new Set();
      const pendingCalls = [];

      const announcePeer = () => {
        if (peerIsOpen && localStream && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'peer-id', peerId: currentPeer.id }));
        }
      };

      const answerCall = (call) => {
        if (callRef.current && callRef.current !== call) {
          callRef.current.close();
        }
        call.answer(localStream);
        call.on('stream', (remoteStream) => {
          attachRemoteStream(remoteStream);
        });
        callRef.current = call;
      };

      const callPeer = (remotePeerId) => {
        if (
          !localStream ||
          remotePeerId === currentPeer.id ||
          announcedPeers.has(remotePeerId) ||
          currentPeer.id > remotePeerId
        ) return;
        announcedPeers.add(remotePeerId);
        if (callRef.current) callRef.current.close();
        const call = currentPeer.call(remotePeerId, localStream);
        call.on('stream', (remoteStream) => {
          attachRemoteStream(remoteStream);
        });
        callRef.current = call;
      };

      currentPeer.on('open', () => {
        if (cancelled) return;
        peerIsOpen = true;
        setConnectionStatus('Waiting for the other participant...');
        announcePeer();
      });

      currentPeer.on('error', (error) => {
        if (cancelled) return;
        console.error('Video connection failed:', error);
        setConnectionError('The video connection could not be established. Please leave and rejoin.');
        setConnectionStatus('Connection unavailable');
      });

      currentPeer.on('call', (call) => {
        if (!localStream) {
          pendingCalls.push(call);
          return;
        }
        answerCall(call);
      });

      ws.onopen = announcePeer;
      ws.onerror = () => {
        if (cancelled) return;
        setConnectionError('Secure session signaling is unavailable. Please try again.');
        setConnectionStatus('Connection unavailable');
      };
      ws.onclose = () => {
        if (!cancelled) setConnectionStatus('Disconnected');
      };

      ws.onmessage = (event) => {
        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        if (payload.type === 'peer-id' && payload.peerId) {
          const isNewPeer = !remotePeerIds.has(payload.peerId);
          remotePeerIds.add(payload.peerId);
          if (isNewPeer) {
            announcePeer();
          }
          callPeer(payload.peerId);
          return;
        }

        if (payload.type === 'chat') {
          setMessages((prev) => [...prev, { id: Date.now(), sender: 'remote', text: payload.message }]);
        }
      };

      navigator.mediaDevices.getUserMedia(mediaConstraints).then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        localStream = stream;
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        while (pendingCalls.length > 0) {
          answerCall(pendingCalls.shift());
        }
        announcePeer();
        remotePeerIds.forEach(callPeer);
      }).catch((error) => {
        if (cancelled) return;
        console.error('Camera and microphone access failed:', error);
        const message = error.name === 'NotAllowedError'
          ? 'Camera and microphone access was blocked. Allow both permissions in your browser and rejoin.'
          : 'Camera and microphone access is required for a video session.';
        setConnectionError(message);
        setConnectionStatus('Media access required');
      });
    };

    setupPeer();

    return () => {
      cancelled = true;
      const stream = localVideoRef.current?.srcObject;
      stream?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (socketRef.current) socketRef.current.close();
      if (peerRef.current) peerRef.current.destroy();
    };
  }, [id, sessionId, wsProtocol]);

  const toggleMute = async () => {
    await enableRemoteAudio();
    const stream = localStreamRef.current || localVideoRef.current?.srcObject;
    const audioTracks = stream?.getAudioTracks() || [];
    if (audioTracks.length === 0) {
      setConnectionError('Microphone is unavailable. Leave and rejoin the session, then allow microphone access.');
      return;
    }

    const nextMuted = !isMuted;
    audioTracks.forEach((track) => {
      track.enabled = !nextMuted;
    });
    const audioSender = callRef.current?.peerConnection
      ?.getSenders()
      .find((sender) => sender.track?.kind === 'audio');
    if (audioSender?.track) {
      audioSender.track.enabled = !nextMuted;
    }
    setIsMuted(nextMuted);
  };

  const toggleCamera = () => {
    const stream = localVideoRef.current?.srcObject;
    if (!stream) return;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !track.enabled;
    });
    setIsCameraOff((prev) => !prev);
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }

    const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
    const videoSender = callRef.current?.peerConnection
      ?.getSenders()
      .find((candidate) => candidate.track?.kind === 'video');

    if (videoSender && cameraTrack) {
      videoSender.replaceTrack(cameraTrack);
    }
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    setIsSharingScreen(false);
  };

  const toggleScreenShare = async () => {
    if (!isScreenShareSupported) {
      setConnectionError('Screen sharing is not supported by this mobile browser. Use the laptop for screen sharing.');
      return;
    }

    if (isSharingScreen) {
      stopScreenShare();
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      screenStreamRef.current = screenStream;

      if (screenVideoRef.current) screenVideoRef.current.srcObject = screenStream;
      setIsSharingScreen(true);

      const videoSender = callRef.current?.peerConnection
        ?.getSenders()
        .find((candidate) => candidate.track?.kind === 'video');
      if (videoSender && screenTrack) {
        videoSender.replaceTrack(screenTrack);
      }

      screenTrack.onended = () => {
        stopScreenShare();
      };
    } catch (error) {
      console.error('Screen sharing failed:', error);
    }
  };

  const sendChatMessage = () => {
    const trimmed = chatInput.trim();
    if (!trimmed) return;

    const message = { id: Date.now(), sender: 'self', text: trimmed };
    setMessages((prev) => [...prev, message]);
    setChatInput('');

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'chat', message: trimmed }));
    }
  };

  const endCall = () => {
    setShowEndCallModal(false);
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    if (callRef.current) callRef.current.close();
    if (peerRef.current) peerRef.current.destroy();
    if (socketRef.current) socketRef.current.close();
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-white md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-violet-300">Live Session</p>
            <h1 className="mt-2 text-3xl font-bold">Video Consultation</h1>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-200">
            <Users className="h-4 w-4" />
            {connectionStatus}
          </div>
        </div>
        {connectionError && (
          <div className="mb-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100" role="alert">
            {connectionError}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <div className="rounded-[30px] border border-slate-700 bg-slate-900/70 p-4 shadow-2xl shadow-slate-950/40">
            <div className="relative overflow-hidden rounded-[26px] border border-slate-700 bg-slate-950">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className={`${isSharingScreen ? 'pointer-events-none absolute opacity-0' : 'block'} h-[560px] w-full object-cover`}
              />
              <video
                ref={screenVideoRef}
                autoPlay
                muted
                playsInline
                className={`${isSharingScreen ? 'block' : 'hidden'} h-[560px] w-full bg-slate-950 object-contain`}
              />

              <div className="absolute bottom-4 right-4 h-40 w-28 overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950 shadow-xl">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-slate-800/70 p-3">
              <button
                type="button"
                onClick={toggleMute}
                className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:border-slate-500"
              >
                {isMuted ? <MicOff className="h-4 w-4 text-red-400" /> : <Mic className="h-4 w-4 text-emerald-400" />}
                {isMuted ? 'Unmute' : 'Mute'}
              </button>

              <button
                type="button"
                onClick={toggleCamera}
                className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:border-slate-500"
              >
                {isCameraOff ? <CameraOff className="h-4 w-4 text-red-400" /> : <Camera className="h-4 w-4 text-emerald-400" />}
                {isCameraOff ? 'Turn Camera On' : 'Turn Camera Off'}
              </button>

              <button
                type="button"
                onClick={toggleScreenShare}
                disabled={!isScreenShareSupported}
                className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:border-slate-500"
              >
                <MonitorUp className="h-4 w-4 text-violet-400" />
                {isScreenShareSupported
                  ? (isSharingScreen ? 'Stop Sharing' : 'Share Screen')
                  : 'Share Screen (Laptop only)'}
              </button>

              <button
                type="button"
                onClick={() => setShowEndCallModal(true)}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-500/20"
              >
                <PhoneOff className="h-4 w-4" />
                End Call
              </button>
            </div>
          </div>

          <aside className="rounded-[30px] border border-slate-700 bg-slate-900/70 p-4 shadow-2xl shadow-slate-950/40">
            <div className="mb-4 grid grid-cols-2 rounded-2xl border border-slate-700 bg-slate-800/80 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={[
                  'flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium',
                  activeTab === 'chat' ? 'bg-violet-500 text-white' : 'text-slate-300',
                ].join(' ')}
              >
                <MessageSquareText className="h-4 w-4" />
                Session Chat
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={[
                  'flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium',
                  activeTab === 'notes' ? 'bg-violet-500 text-white' : 'text-slate-300',
                ].join(' ')}
              >
                <NotebookPen className="h-4 w-4" />
                Private Notes
              </button>
            </div>

            {activeTab === 'chat' ? (
              <div className="flex h-[560px] flex-col">
                <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950/60 p-3">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={[
                        'max-w-[85%] rounded-2xl px-3 py-2 text-sm',
                        message.sender === 'self'
                          ? 'ml-auto bg-violet-500 text-white'
                          : message.sender === 'system'
                            ? 'mx-auto border border-slate-700 bg-slate-800 text-slate-300'
                            : 'border border-slate-700 bg-slate-800 text-slate-200',
                      ].join(' ')}
                    >
                      {message.text}
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') sendChatMessage();
                    }}
                    placeholder="Type a message..."
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={sendChatMessage}
                    className="rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-400"
                  >
                    Send
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex h-[560px] flex-col">
                <label className="mb-2 text-sm font-medium text-slate-300">Private session notes</label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Record key observations, emotional cues, or support notes..."
                  className="h-full resize-none rounded-2xl border border-slate-700 bg-slate-950/60 p-3 text-sm text-white placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
                />
              </div>
            )}
          </aside>
        </div>
      </div>

      {showEndCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[28px] border border-slate-700 bg-slate-900/95 p-5 shadow-2xl shadow-slate-950/60">
            <h3 className="text-2xl font-bold text-white">End session?</h3>
            <p className="mt-2 text-sm text-slate-300">
              This will end the live session. You can reconnect later if needed.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowEndCallModal(false)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={endCall}
                className="rounded-xl bg-gradient-to-r from-red-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white"
              >
                End Call
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}